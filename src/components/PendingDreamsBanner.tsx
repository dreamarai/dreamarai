import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { LocalNotifications } from "@capacitor/local-notifications";
import { usePlatform } from "@/hooks/usePlatform";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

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

export const PendingDreamsBanner = () => {
  const [pendingDreams, setPendingDreams] = useState<PendingDream[]>([]);
  const [dismissed, setDismissed] = useState(false);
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
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setPendingDreams((data as PendingDream[]) || []);
    } catch (error) {
      console.error("Error fetching pending dreams:", error);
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
              id: NOTIFICATION_ID_DREAM_READY + Math.floor(Math.random() * 1000),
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

    // Always show toast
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
          tier: "premium",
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

  // Subscribe to realtime updates
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const setupSubscription = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      channel = supabase
        .channel("pending_dreams_banner")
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
              await handleCompletedDream(updatedDream);
            } else if (updatedDream.status === "failed") {
              toast({
                title: "Dream generation failed",
                description: updatedDream.error_message || "Please try again",
                variant: "destructive",
              });
              
              await supabase
                .from("pending_dreams")
                .delete()
                .eq("id", updatedDream.id);
            }

            fetchPendingDreams();
          }
        )
        .subscribe();
    };

    setupSubscription();
    fetchPendingDreams();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [fetchPendingDreams, handleCompletedDream, toast]);

  if (pendingDreams.length === 0 || dismissed) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        className="bg-gradient-to-r from-primary/20 via-accent/20 to-primary/20 border border-primary/30 rounded-lg p-3 mb-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <Sparkles className="h-3 w-3 text-yellow-400 absolute -top-1 -right-1 animate-pulse" />
            </div>
            <div>
              <p className="text-sm font-medium">
                {pendingDreams.length === 1
                  ? "Creating your dream..."
                  : `Creating ${pendingDreams.length} dreams...`}
              </p>
              <p className="text-xs text-muted-foreground">
                We'll notify you when {pendingDreams.length === 1 ? "it's" : "they're"} ready
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setDismissed(true)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
