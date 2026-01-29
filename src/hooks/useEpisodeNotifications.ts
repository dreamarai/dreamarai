import { useEffect, useCallback, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { LocalNotifications } from "@capacitor/local-notifications";
import { usePlatform } from "@/hooks/usePlatform";

const EPISODE_NOTIFICATION_ID_BASE = 300;

interface PendingEpisode {
  id: string;
  user_id: string;
  dream_ids: string[];
  arc_name: string | null;
  duration: number;
  status: string;
  video_url: string | null;
  audio_url: string | null;
  narrative: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export const useEpisodeNotifications = () => {
  const { toast } = useToast();
  const { isNative } = usePlatform();
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const [pendingEpisodes, setPendingEpisodes] = useState<PendingEpisode[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch pending episodes
  const fetchPendingEpisodes = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setPendingEpisodes([]);
        setIsLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("pending_episodes")
        .select("*")
        .eq("user_id", user.id)
        .in("status", ["pending", "processing"])
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      // Type assertion since we know the shape matches
      setPendingEpisodes((data as unknown as PendingEpisode[]) || []);
    } catch (error) {
      console.error("Error fetching pending episodes:", error);
      setPendingEpisodes([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Show notification when episode is ready
  const showEpisodeReadyNotification = useCallback(async (arcName: string | null) => {
    // Always show toast
    toast({
      title: "🎬 Episode Ready!",
      description: arcName 
        ? `Your "${arcName}" episode is ready to watch` 
        : "Your dream episode has finished generating",
    });

    // Show local notification on native platforms
    if (isNative) {
      try {
        const { display } = await LocalNotifications.checkPermissions();
        if (display === "granted") {
          await LocalNotifications.schedule({
            notifications: [{
              id: EPISODE_NOTIFICATION_ID_BASE + Math.floor(Math.random() * 1000),
              title: "🎬 Your episode is ready!",
              body: arcName 
                ? `"${arcName}" episode has finished generating` 
                : "Your dream episode is ready to watch",
              schedule: { at: new Date(Date.now() + 500) },
              extra: { type: "episode_ready" },
            }],
          });
        }
      } catch (error) {
        console.log("Could not show episode notification:", error);
      }
    }
  }, [isNative, toast]);

  // Show error notification
  const showEpisodeErrorNotification = useCallback((errorMessage: string | null) => {
    toast({
      title: "Episode Generation Failed",
      description: errorMessage || "There was an error generating your episode. Please try again.",
      variant: "destructive",
    });
  }, [toast]);

  // Remove completed/failed episode from pending list
  const removeFromPending = useCallback((episodeId: string) => {
    setPendingEpisodes(prev => prev.filter(e => e.id !== episodeId));
  }, []);

  // Set up realtime subscription
  useEffect(() => {
    const setupSubscription = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Initial fetch
      await fetchPendingEpisodes();

      // Subscribe to changes
      channelRef.current = supabase
        .channel("pending_episodes_notifications")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "pending_episodes",
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            if (payload.eventType === "INSERT") {
              const newEpisode = payload.new as unknown as PendingEpisode;
              if (newEpisode.status === "pending" || newEpisode.status === "processing") {
                setPendingEpisodes(prev => [newEpisode, ...prev]);
              }
            } else if (payload.eventType === "UPDATE") {
              const updatedEpisode = payload.new as unknown as PendingEpisode;
              
              if (updatedEpisode.status === "completed") {
                showEpisodeReadyNotification(updatedEpisode.arc_name);
                removeFromPending(updatedEpisode.id);
              } else if (updatedEpisode.status === "failed") {
                showEpisodeErrorNotification(updatedEpisode.error_message);
                removeFromPending(updatedEpisode.id);
              } else {
                // Update status in list
                setPendingEpisodes(prev => 
                  prev.map(e => e.id === updatedEpisode.id ? updatedEpisode : e)
                );
              }
            } else if (payload.eventType === "DELETE") {
              const deletedEpisode = payload.old as unknown as PendingEpisode;
              removeFromPending(deletedEpisode.id);
            }
          }
        )
        .subscribe();
    };

    setupSubscription();

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [fetchPendingEpisodes, showEpisodeReadyNotification, showEpisodeErrorNotification, removeFromPending]);

  return {
    pendingEpisodes,
    isLoading,
    refetch: fetchPendingEpisodes,
  };
};
