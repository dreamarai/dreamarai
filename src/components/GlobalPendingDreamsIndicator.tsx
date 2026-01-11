import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate, useLocation } from "react-router-dom";
import { LocalNotifications } from "@capacitor/local-notifications";
import { usePlatform } from "@/hooks/usePlatform";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Sparkles, Eye } from "lucide-react";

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

export const GlobalPendingDreamsIndicator = () => {
  const [pendingDreams, setPendingDreams] = useState<PendingDream[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { isNative } = usePlatform();

  // Check auth status
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setIsAuthenticated(!!user);
    };
    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setIsAuthenticated(!!session?.user);
    });

    return () => subscription.unsubscribe();
  }, []);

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

    toast({
      title: "✨ Dream Ready!",
      description: dreamTitle ? `"${dreamTitle}" has been visualized` : "Your dream is ready to view",
    });
  }, [isNative, toast]);

  // Handle completed dream
  const handleCompletedDream = useCallback(async (pendingDream: PendingDream) => {
    if (!pendingDream.dream_id) return;

    try {
      const { data: dream, error } = await supabase
        .from("dreams")
        .select("*")
        .eq("id", pendingDream.dream_id)
        .single();

      if (error) throw error;

      await showDreamReadyNotification(dream.title);

      await supabase
        .from("pending_dreams")
        .delete()
        .eq("id", pendingDream.id);

      navigate("/dream-result", {
        state: {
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
    if (!isAuthenticated) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;

    const setupSubscription = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      channel = supabase
        .channel("global_pending_dreams")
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
  }, [isAuthenticated, fetchPendingDreams, handleCompletedDream, toast]);

  // Don't show on auth pages or if no pending dreams
  if (!isAuthenticated || pendingDreams.length === 0) {
    return null;
  }

  // Don't show on journal page (they just submitted)
  if (location.pathname === "/journal") {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.8, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.8, y: 20 }}
        className="fixed bottom-20 right-4 z-50"
      >
        <motion.button
          onClick={() => setIsExpanded(!isExpanded)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="relative bg-gradient-to-r from-primary to-accent text-primary-foreground rounded-full shadow-lg flex items-center gap-2 px-4 py-3"
        >
          {/* Animated background glow */}
          <motion.div
            className="absolute inset-0 bg-gradient-to-r from-primary/50 to-accent/50 rounded-full blur-md"
            animate={{ 
              scale: [1, 1.2, 1],
              opacity: [0.5, 0.8, 0.5]
            }}
            transition={{ 
              duration: 2, 
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
          
          {/* Content */}
          <div className="relative flex items-center gap-2">
            <div className="relative">
              <Loader2 className="h-5 w-5 animate-spin" />
              <Sparkles className="h-3 w-3 text-yellow-300 absolute -top-1 -right-1 animate-pulse" />
            </div>
            
            <AnimatePresence mode="wait">
              {isExpanded ? (
                <motion.div
                  key="expanded"
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: "auto", opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  className="overflow-hidden whitespace-nowrap"
                >
                  <div className="flex flex-col items-start text-left">
                    <span className="text-sm font-medium">
                      {pendingDreams.length === 1 ? "Creating dream..." : `Creating ${pendingDreams.length} dreams...`}
                    </span>
                    <span className="text-xs opacity-80">
                      {pendingDreams[0]?.title?.substring(0, 20) || "Processing"}
                      {(pendingDreams[0]?.title?.length || 0) > 20 ? "..." : ""}
                    </span>
                  </div>
                </motion.div>
              ) : (
                <motion.span
                  key="collapsed"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-sm font-medium"
                >
                  {pendingDreams.length}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          {/* Badge for multiple dreams */}
          {!isExpanded && pendingDreams.length > 1 && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute -top-1 -right-1 bg-yellow-400 text-yellow-900 text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center"
            >
              {pendingDreams.length}
            </motion.div>
          )}
        </motion.button>
      </motion.div>
    </AnimatePresence>
  );
};
