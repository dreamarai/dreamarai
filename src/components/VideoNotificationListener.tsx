import { useVideoNotifications } from "@/hooks/useVideoNotifications";

/**
 * Global component that listens for video completion events
 * and shows notifications when videos are ready.
 * Should be mounted once at app level.
 */
export const VideoNotificationListener = () => {
  // This hook sets up the realtime subscription
  useVideoNotifications();
  
  // No UI rendered - just the subscription
  return null;
};
