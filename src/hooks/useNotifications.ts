import { useEffect, useState, useCallback } from "react";
import { LocalNotifications, ScheduleOptions, PendingLocalNotificationSchema } from "@capacitor/local-notifications";
import { supabase } from "@/integrations/supabase/client";

interface NotificationSettings {
  enabled: boolean;
  wakeTime: string; // HH:mm format
  preWakeEnabled: boolean;
  dreamFadingEnabled: boolean;
  continueEnabled: boolean;
  streakEnabled: boolean;
}

const NOTIFICATION_IDS = {
  PRE_WAKE: 1,
  DREAM_FADING: 2,
  CONTINUE_DREAM: 3,
  STREAK_MILESTONE: 4,
  FREE_FACE_EARNED: 5,
};

const PRE_WAKE_MESSAGES = [
  { title: "Good morning ☀️", body: "Ready to capture your dream before it fades?" },
  { title: "Dream Memory Window", body: "Your dream is waiting... jot it down while it's still clear." },
  { title: "Morning, dreamer 🌙", body: "Log last night's dream before the memory fades." },
];

const DREAM_FADING_MESSAGES = [
  { title: "Still time to log", body: "There's still time to log last night's dream if you remember any fragments." },
  { title: "Dream fragments?", body: "Even a few words help keep the dream alive for later visualisation." },
];

const CONTINUE_MESSAGES = [
  { title: "Continue your dream?", body: "Want to continue last night's dream?" },
  { title: "Dream story paused", body: "Your dream story was paused — resume when ready." },
];

const STREAK_MESSAGES: Record<number, { title: string; body: string }> = {
  3: { title: "🔥 3-Day Streak!", body: "You've unlocked 1 free face insertion! Log a dream to keep it going." },
  7: { title: "🔥 7-Day Streak!", body: "One week of dreaming! Your free face insertion awaits." },
  14: { title: "🔥 2 Week Streak!", body: "Two weeks strong! Keep the dream alive for free rewards." },
  30: { title: "🌟 30-Day Streak!", body: "A whole month of dream journaling! You're a dream master." },
};

const FREE_FACE_MESSAGES = [
  { title: "🎁 Free Face Insertion!", body: "You've earned a free face insertion from your streak. Use it today!" },
  { title: "✨ Reward Unlocked!", body: "Your streak earned you a free face insertion. Add yourself to a dream!" },
];

const getRandomMessage = (messages: { title: string; body: string }[]) => {
  return messages[Math.floor(Math.random() * messages.length)];
};

export const useNotifications = () => {
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [settings, setSettings] = useState<NotificationSettings>({
    enabled: false,
    wakeTime: "07:00",
    preWakeEnabled: true,
    dreamFadingEnabled: true,
    continueEnabled: true,
    streakEnabled: true,
  });
  const [loading, setLoading] = useState(true);

  // Check and request permissions
  const checkPermissions = useCallback(async () => {
    try {
      const { display } = await LocalNotifications.checkPermissions();
      if (display === "granted") {
        setPermissionGranted(true);
        return true;
      }
      return false;
    } catch (error) {
      console.log("Notifications not available (web environment):", error);
      return false;
    }
  }, []);

  const requestPermissions = useCallback(async () => {
    try {
      const { display } = await LocalNotifications.requestPermissions();
      const granted = display === "granted";
      setPermissionGranted(granted);
      return granted;
    } catch (error) {
      console.log("Notifications not available:", error);
      return false;
    }
  }, []);

  // Load settings from profile
  const loadSettings = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("notification_time")
        .eq("id", user.id)
        .single();

      if (profile?.notification_time) {
        // notification_time is stored as HH:mm:ss, extract HH:mm
        const time = profile.notification_time.substring(0, 5);
        setSettings(prev => ({ ...prev, wakeTime: time }));
      }
    } catch (error) {
      console.error("Error loading notification settings:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Save wake time to profile
  const saveWakeTime = useCallback(async (time: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from("profiles")
        .update({ notification_time: `${time}:00` })
        .eq("id", user.id);

      setSettings(prev => ({ ...prev, wakeTime: time }));
    } catch (error) {
      console.error("Error saving wake time:", error);
    }
  }, []);

  // Cancel all scheduled notifications
  const cancelAllNotifications = useCallback(async () => {
    try {
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map(n => ({ id: n.id })),
        });
      }
    } catch (error) {
      console.log("Error canceling notifications:", error);
    }
  }, []);

  // Schedule pre-wake notification (30 min before wake time)
  const schedulePreWakeNotification = useCallback(async () => {
    if (!settings.preWakeEnabled || !permissionGranted) return;

    try {
      const [hours, minutes] = settings.wakeTime.split(":").map(Number);
      const now = new Date();
      const scheduledTime = new Date();
      
      // Set to 30 minutes before wake time
      let preWakeHours = hours;
      let preWakeMinutes = minutes - 30;
      if (preWakeMinutes < 0) {
        preWakeMinutes += 60;
        preWakeHours -= 1;
        if (preWakeHours < 0) preWakeHours = 23;
      }
      
      scheduledTime.setHours(preWakeHours, preWakeMinutes, 0, 0);
      
      // If time has passed today, schedule for tomorrow
      if (scheduledTime <= now) {
        scheduledTime.setDate(scheduledTime.getDate() + 1);
      }

      const message = getRandomMessage(PRE_WAKE_MESSAGES);

      await LocalNotifications.schedule({
        notifications: [{
          id: NOTIFICATION_IDS.PRE_WAKE,
          title: message.title,
          body: message.body,
          schedule: {
            at: scheduledTime,
            every: "day",
            allowWhileIdle: true,
          },
          sound: undefined, // Silent notification
          extra: { type: "pre_wake" },
        }],
      });

      console.log("Pre-wake notification scheduled for:", scheduledTime);
    } catch (error) {
      console.error("Error scheduling pre-wake notification:", error);
    }
  }, [settings.wakeTime, settings.preWakeEnabled, permissionGranted]);

  // Schedule dream fading notification (midday)
  const scheduleDreamFadingNotification = useCallback(async () => {
    if (!settings.dreamFadingEnabled || !permissionGranted) return;

    try {
      const now = new Date();
      const scheduledTime = new Date();
      scheduledTime.setHours(12, 0, 0, 0);
      
      if (scheduledTime <= now) {
        scheduledTime.setDate(scheduledTime.getDate() + 1);
      }

      const message = getRandomMessage(DREAM_FADING_MESSAGES);

      await LocalNotifications.schedule({
        notifications: [{
          id: NOTIFICATION_IDS.DREAM_FADING,
          title: message.title,
          body: message.body,
          schedule: {
            at: scheduledTime,
            every: "day",
            allowWhileIdle: true,
          },
          extra: { type: "dream_fading" },
        }],
      });

      console.log("Dream fading notification scheduled for:", scheduledTime);
    } catch (error) {
      console.error("Error scheduling dream fading notification:", error);
    }
  }, [settings.dreamFadingEnabled, permissionGranted]);

  // Schedule continue dream notification (24h after last dream)
  const scheduleContinueDreamNotification = useCallback(async (lastDreamTime: Date) => {
    if (!settings.continueEnabled || !permissionGranted) return;

    try {
      const scheduledTime = new Date(lastDreamTime);
      scheduledTime.setDate(scheduledTime.getDate() + 1);
      
      // Don't schedule if it's in the past
      if (scheduledTime <= new Date()) return;

      const message = getRandomMessage(CONTINUE_MESSAGES);

      await LocalNotifications.schedule({
        notifications: [{
          id: NOTIFICATION_IDS.CONTINUE_DREAM,
          title: message.title,
          body: message.body,
          schedule: {
            at: scheduledTime,
            allowWhileIdle: true,
          },
          extra: { type: "continue_dream" },
        }],
      });

      console.log("Continue dream notification scheduled for:", scheduledTime);
    } catch (error) {
      console.error("Error scheduling continue dream notification:", error);
    }
  }, [settings.continueEnabled, permissionGranted]);

  // Show streak milestone notification (called immediately when streak is achieved)
  const showStreakMilestoneNotification = useCallback(async (streakCount: number) => {
    if (!settings.streakEnabled || !permissionGranted) return;

    try {
      const message = STREAK_MESSAGES[streakCount];
      if (!message) return; // Only notify on specific milestones

      await LocalNotifications.schedule({
        notifications: [{
          id: NOTIFICATION_IDS.STREAK_MILESTONE,
          title: message.title,
          body: message.body,
          schedule: {
            at: new Date(Date.now() + 1000), // Show in 1 second
            allowWhileIdle: true,
          },
          extra: { type: "streak_milestone", streakCount },
        }],
      });

      console.log("Streak milestone notification scheduled for streak:", streakCount);
    } catch (error) {
      console.error("Error scheduling streak milestone notification:", error);
    }
  }, [settings.streakEnabled, permissionGranted]);

  // Show free face insertion earned notification (for free users at 3+ day streak)
  const showFreeFaceEarnedNotification = useCallback(async () => {
    if (!settings.streakEnabled || !permissionGranted) return;

    try {
      const message = getRandomMessage(FREE_FACE_MESSAGES);

      await LocalNotifications.schedule({
        notifications: [{
          id: NOTIFICATION_IDS.FREE_FACE_EARNED,
          title: message.title,
          body: message.body,
          schedule: {
            at: new Date(Date.now() + 2000), // Show in 2 seconds (after streak notification)
            allowWhileIdle: true,
          },
          extra: { type: "free_face_earned" },
        }],
      });

      console.log("Free face earned notification scheduled");
    } catch (error) {
      console.error("Error scheduling free face earned notification:", error);
    }
  }, [settings.streakEnabled, permissionGranted]);

  // Enable notifications
  const enableNotifications = useCallback(async () => {
    const granted = await requestPermissions();
    if (granted) {
      setSettings(prev => ({ ...prev, enabled: true }));
      await schedulePreWakeNotification();
      await scheduleDreamFadingNotification();
    }
    return granted;
  }, [requestPermissions, schedulePreWakeNotification, scheduleDreamFadingNotification]);

  // Disable notifications
  const disableNotifications = useCallback(async () => {
    await cancelAllNotifications();
    setSettings(prev => ({ ...prev, enabled: false }));
  }, [cancelAllNotifications]);

  // Update settings
  const updateSettings = useCallback(async (newSettings: Partial<NotificationSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
    
    // Reschedule notifications with new settings
    await cancelAllNotifications();
    if (settings.enabled) {
      await schedulePreWakeNotification();
      await scheduleDreamFadingNotification();
    }
  }, [settings.enabled, cancelAllNotifications, schedulePreWakeNotification, scheduleDreamFadingNotification]);

  // Initialize
  useEffect(() => {
    const init = async () => {
      await checkPermissions();
      await loadSettings();
    };
    init();
  }, [checkPermissions, loadSettings]);

  // Listen for notification clicks
  useEffect(() => {
    const setupListeners = async () => {
      try {
        await LocalNotifications.addListener("localNotificationActionPerformed", (notification) => {
          console.log("Notification clicked:", notification);
          const type = notification.notification.extra?.type;
          
          if (type === "pre_wake" || type === "dream_fading") {
            // Navigate to dream journal
            window.location.href = "/journal";
          } else if (type === "continue_dream") {
            // Navigate to dreams list
            window.location.href = "/dreams";
          } else if (type === "streak_milestone" || type === "free_face_earned") {
            // Navigate to journal to use the free face
            window.location.href = "/journal";
          }
        });
      } catch (error) {
        console.log("Notification listeners not available:", error);
      }
    };
    
    setupListeners();
    
    return () => {
      LocalNotifications.removeAllListeners();
    };
  }, []);

  return {
    permissionGranted,
    settings,
    loading,
    enableNotifications,
    disableNotifications,
    saveWakeTime,
    updateSettings,
    scheduleContinueDreamNotification,
    showStreakMilestoneNotification,
    showFreeFaceEarnedNotification,
  };
};
