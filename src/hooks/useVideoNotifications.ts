import { useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { LocalNotifications } from "@capacitor/local-notifications";
import { usePlatform } from "@/hooks/usePlatform";

const VIDEO_NOTIFICATION_ID_BASE = 200;
const PENDING_VIDEOS_KEY = "pending_video_generations";

interface PendingVideo {
  dreamId: string;
  title: string;
  startedAt: number;
}

// Get pending videos from localStorage
const getPendingVideos = (): PendingVideo[] => {
  try {
    const stored = localStorage.getItem(PENDING_VIDEOS_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
};

// Save pending videos to localStorage
const savePendingVideos = (videos: PendingVideo[]) => {
  localStorage.setItem(PENDING_VIDEOS_KEY, JSON.stringify(videos));
};

export const useVideoNotifications = () => {
  const { toast } = useToast();
  const { isNative } = usePlatform();
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Add a video to the pending list
  const trackVideoGeneration = useCallback((dreamId: string, title: string) => {
    const pending = getPendingVideos();
    
    // Don't add duplicates
    if (pending.some(v => v.dreamId === dreamId)) {
      return;
    }
    
    pending.push({
      dreamId,
      title,
      startedAt: Date.now(),
    });
    
    savePendingVideos(pending);
    console.log("Tracking video generation for dream:", dreamId);
  }, []);

  // Show notification when video is ready
  const showVideoReadyNotification = useCallback(async (title: string) => {
    // Always show toast
    toast({
      title: "🎬 Video Ready!",
      description: title 
        ? `Your video for "${title}" is ready to view` 
        : "Your dream video has finished generating",
    });

    // Show local notification on native platforms
    if (isNative) {
      try {
        const { display } = await LocalNotifications.checkPermissions();
        if (display === "granted") {
          await LocalNotifications.schedule({
            notifications: [{
              id: VIDEO_NOTIFICATION_ID_BASE + Math.floor(Math.random() * 1000),
              title: "🎬 Your video is ready!",
              body: title 
                ? `"${title}" video has finished generating` 
                : "Your dream video is ready to view",
              schedule: { at: new Date(Date.now() + 500) },
              extra: { type: "video_ready" },
            }],
          });
        }
      } catch (error) {
        console.log("Could not show video notification:", error);
      }
    }
  }, [isNative, toast]);

  // Remove a video from pending list
  const removePendingVideo = useCallback((dreamId: string) => {
    const pending = getPendingVideos().filter(v => v.dreamId !== dreamId);
    savePendingVideos(pending);
  }, []);

  // Set up realtime subscription to watch for video completions
  useEffect(() => {
    const setupSubscription = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Clean up any old pending videos (older than 1 hour)
      const pending = getPendingVideos().filter(
        v => Date.now() - v.startedAt < 60 * 60 * 1000
      );
      savePendingVideos(pending);

      if (pending.length === 0) return;

      const dreamIds = pending.map(v => v.dreamId);
      console.log("Setting up video notification subscription for dreams:", dreamIds);

      channelRef.current = supabase
        .channel("video_completions")
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "dreams",
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            const updatedDream = payload.new as { 
              id: string; 
              ai_video_url: string | null; 
              title: string;
            };
            const oldDream = payload.old as { 
              ai_video_url: string | null;
            };

            // Check if this dream was pending a video and now has one
            const wasPending = pending.some(v => v.dreamId === updatedDream.id);
            const videoJustAdded = !oldDream.ai_video_url && updatedDream.ai_video_url;

            if (wasPending && videoJustAdded) {
              console.log("Video completed for dream:", updatedDream.id);
              showVideoReadyNotification(updatedDream.title);
              removePendingVideo(updatedDream.id);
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
  }, [showVideoReadyNotification, removePendingVideo]);

  return {
    trackVideoGeneration,
    removePendingVideo,
  };
};
