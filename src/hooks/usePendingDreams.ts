import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { LocalNotifications } from "@capacitor/local-notifications";
import { usePlatform } from "@/hooks/usePlatform";

interface PendingDream {
  id: string;
  user_id: string;
  description: string;
  emotion: string | null;
  image_style: string | null;
  tags: string[] | null;
  title: string | null;
  face_ids: string[] | null;
  status: string;
  dream_id: string | null;
  error_message: string | null;
  created_at: string;
}

const NOTIFICATION_ID_DREAM_READY = 100;

export const usePendingDreams = () => {
  const [pendingDreams, setPendingDreams] = useState<PendingDream[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { isNative } = usePlatform();

  // Fetch pending dreams
  const fetchPendingDreams = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("pending_dreams")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setPendingDreams((data as PendingDream[]) || []);
    } catch (error) {
      console.error("Error fetching pending dreams:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Show notification for completed dream
  const showDreamReadyNotification = useCallback(async (dreamTitle: string) => {
    if (isNative) {
      try {
        const { display } = await LocalNotifications.checkPermissions();
        if (display === "granted") {
          await LocalNotifications.schedule({
            notifications: [{
              id: NOTIFICATION_ID_DREAM_READY,
              title: "✨ Your dream is ready!",
              body: dreamTitle ? `"${dreamTitle}" has been visualized` : "Your dream visualization is complete",
              schedule: { at: new Date(Date.now() + 500) },
              extra: { type: "dream_ready" },
            }],
          });
        }
      } catch (error) {
        console.log("Could not show notification:", error);
      }
    }

    // Always show toast as fallback
    toast({
      title: "✨ Dream Ready!",
      description: dreamTitle ? `"${dreamTitle}" has been visualized` : "Your dream is ready to view",
    });
  }, [isNative, toast]);

  // Handle completed dream - navigate to result
  const handleCompletedDream = useCallback(async (pendingDream: PendingDream) => {
    if (!pendingDream.dream_id) return;

    try {
      // Fetch the completed dream data
      const { data: dream, error } = await supabase
        .from("dreams")
        .select("*")
        .eq("id", pendingDream.dream_id)
        .single();

      if (error) throw error;

      // Show notification
      await showDreamReadyNotification(dream.title);

      // Remove from pending
      await supabase
        .from("pending_dreams")
        .delete()
        .eq("id", pendingDream.id);

      // Navigate to result - pass dreamId so DreamResult knows it's already saved
      navigate("/dream-result", {
        state: {
          dreamId: dream.id, // Already saved in database
          imageUrl: dream.ai_image_url,
          imageUrlOriginal: dream.ai_image_url_original,
          videoUrl: dream.ai_video_url,
          hasWatermark: dream.has_watermark,
          tier: "premium", // Premium/Ultra users only
          dreamText: dream.description,
          emotion: dream.emotion,
          tags: dream.tags,
          title: dream.title,
          hasFace: dream.has_face,
          faceId: dream.face_id,
          fromBackground: true,
        },
      });
    } catch (error) {
      console.error("Error handling completed dream:", error);
    }
  }, [navigate, showDreamReadyNotification]);

  // Listen for notification taps
  useEffect(() => {
    if (!isNative) return;

    const setupNotificationListener = async () => {
      try {
        await LocalNotifications.addListener("localNotificationActionPerformed", (notification) => {
          const type = notification.notification.extra?.type;
          if (type === "dream_ready") {
            navigate("/dreams");
          }
        });
      } catch (error) {
        console.log("Could not setup notification listener:", error);
      }
    };

    setupNotificationListener();

    return () => {
      LocalNotifications.removeAllListeners();
    };
  }, [isNative, navigate]);

  // Subscribe to realtime updates
  useEffect(() => {
    const setupSubscription = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const channel = supabase
        .channel("pending_dreams_changes")
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "pending_dreams",
            filter: `user_id=eq.${user.id}`,
          },
          async (payload) => {
            const updatedDream = payload.new as PendingDream;
            
            if (updatedDream.status === "completed" && updatedDream.dream_id) {
              // Dream is ready!
              await handleCompletedDream(updatedDream);
            } else if (updatedDream.status === "failed") {
              // Dream generation failed
              toast({
                title: "Dream generation failed",
                description: updatedDream.error_message || "Please try again",
                variant: "destructive",
              });
              
              // Remove failed dream from pending
              await supabase
                .from("pending_dreams")
                .delete()
                .eq("id", updatedDream.id);
            }

            // Refresh the list
            fetchPendingDreams();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    };

    setupSubscription();
    fetchPendingDreams();
  }, [fetchPendingDreams, handleCompletedDream, toast]);

  // Check for any completed dreams on mount (in case we missed the realtime update)
  useEffect(() => {
    const checkCompleted = async () => {
      for (const dream of pendingDreams) {
        if (dream.status === "completed" && dream.dream_id) {
          await handleCompletedDream(dream);
        }
      }
    };

    if (pendingDreams.length > 0) {
      checkCompleted();
    }
  }, [pendingDreams, handleCompletedDream]);

  return {
    pendingDreams: pendingDreams.filter(d => d.status === "pending"),
    loading,
    refetch: fetchPendingDreams,
  };
};
