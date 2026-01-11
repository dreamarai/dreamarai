import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNavigate, useLocation } from "react-router-dom";
import { LocalNotifications } from "@capacitor/local-notifications";
import { usePlatform } from "@/hooks/usePlatform";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Sparkles, RefreshCw, X, User, AlertTriangle } from "lucide-react";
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

interface UserFace {
  id: string;
  face_name: string | null;
  face_image_url: string;
}

const NOTIFICATION_ID_DREAM_READY = 100;

export const GlobalPendingDreamsIndicator = () => {
  const [pendingDreams, setPendingDreams] = useState<PendingDream[]>([]);
  const [failedDreams, setFailedDreams] = useState<PendingDream[]>([]);
  const [userFaces, setUserFaces] = useState<Record<string, UserFace>>({});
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

  // Fetch user faces for display
  const fetchUserFaces = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("user_faces")
        .select("id, face_name, face_image_url")
        .eq("user_id", user.id);

      if (error) throw error;
      
      const facesMap: Record<string, UserFace> = {};
      (data || []).forEach((face) => {
        facesMap[face.id] = face;
      });
      setUserFaces(facesMap);
    } catch (error) {
      console.error("Error fetching user faces:", error);
    }
  }, []);

  // Fetch pending and failed dreams
  const fetchPendingDreams = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("pending_dreams")
        .select("*")
        .eq("user_id", user.id)
        .in("status", ["pending", "failed"])
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      const allDreams = (data as PendingDream[]) || [];
      setPendingDreams(allDreams.filter(d => d.status === "pending"));
      setFailedDreams(allDreams.filter(d => d.status === "failed"));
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

  // Retry failed dream
  const handleRetry = useCallback(async (failedDream: PendingDream) => {
    // Convert emotion string to number (0-100 scale)
    const emotionToValue = (emotion: string | null): number => {
      const emotionMap: Record<string, number> = {
        "terrified": 0,
        "anxious": 20,
        "calm": 40,
        "content": 50,
        "happy": 60,
        "peaceful": 70,
        "joyful": 80,
        "blissful": 90,
        "euphoric": 100,
      };
      return emotionMap[emotion || ""] ?? 50;
    };

    // Navigate to journal with pre-populated data
    navigate("/journal", {
      state: {
        description: failedDream.description,
        emotion: emotionToValue(failedDream.emotion),
        imageStyle: failedDream.image_style || "animated",
        selectedFaces: failedDream.face_ids || [],
        retryFromFailed: true,
      },
    });

    // Delete the failed dream entry
    await supabase
      .from("pending_dreams")
      .delete()
      .eq("id", failedDream.id);

    toast({
      title: "Dream restored",
      description: "Your dream inputs have been loaded. Try again!",
    });
  }, [navigate, toast]);

  // Dismiss failed dream
  const handleDismissFailedDream = useCallback(async (failedDream: PendingDream) => {
    await supabase
      .from("pending_dreams")
      .delete()
      .eq("id", failedDream.id);
    
    setFailedDreams(prev => prev.filter(d => d.id !== failedDream.id));
  }, []);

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
                description: "Tap the indicator to retry",
                variant: "destructive",
              });
            }

            fetchPendingDreams();
          }
        )
        .subscribe();
    };

    setupSubscription();
    fetchPendingDreams();
    fetchUserFaces();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [isAuthenticated, fetchPendingDreams, fetchUserFaces, handleCompletedDream, toast]);

  const totalCount = pendingDreams.length + failedDreams.length;

  // Don't show on auth pages or if no dreams to show
  if (!isAuthenticated || totalCount === 0) {
    return null;
  }

  // Don't show on journal page (they just submitted or are retrying)
  if (location.pathname === "/journal") {
    return null;
  }

  // Get faces for a dream
  const getFacesForDream = (faceIds: string[] | null): UserFace[] => {
    if (!faceIds || faceIds.length === 0) return [];
    return faceIds
      .map(id => userFaces[id])
      .filter(Boolean);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.8, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.8, y: 20 }}
        className="fixed bottom-20 right-4 z-50"
      >
        {/* Expanded panel showing details */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute bottom-16 right-0 w-80 bg-card border border-border rounded-xl shadow-xl p-4 mb-2"
            >
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {/* Failed dreams first */}
                {failedDreams.map((dream, index) => {
                  const faces = getFacesForDream(dream.face_ids);
                  return (
                    <div 
                      key={dream.id} 
                      className="bg-destructive/10 border border-destructive/30 rounded-lg p-3"
                    >
                      <div className="flex items-start gap-2 mb-2">
                        <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-destructive">
                            #{failedDreams.length - index} Failed
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {dream.title || dream.description?.substring(0, 40) + "..."}
                          </p>
                        </div>
                      </div>
                      
                      {/* Show faces if any */}
                      {faces.length > 0 && (
                        <div className="flex items-center gap-1 mb-2">
                          <User className="h-3 w-3 text-muted-foreground" />
                          <div className="flex -space-x-2">
                            {faces.map((face, fIdx) => (
                              <div 
                                key={face.id}
                                className="relative"
                                title={face.face_name || `Face ${fIdx + 1}`}
                              >
                                <img 
                                  src={face.face_image_url} 
                                  alt={face.face_name || `Face ${fIdx + 1}`}
                                  className="h-6 w-6 rounded-full border-2 border-card object-cover"
                                />
                                <span className="absolute -bottom-1 -right-1 bg-primary text-[8px] text-primary-foreground rounded-full h-3 w-3 flex items-center justify-center font-bold">
                                  {fIdx + 1}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <p className="text-xs text-destructive/80 mb-2">
                        {dream.error_message || "Generation failed"}
                      </p>
                      
                      <div className="flex gap-2">
                        <Button 
                          size="sm" 
                          variant="default"
                          className="flex-1 h-7 text-xs"
                          onClick={() => handleRetry(dream)}
                        >
                          <RefreshCw className="h-3 w-3 mr-1" />
                          Retry
                        </Button>
                        <Button 
                          size="sm" 
                          variant="ghost"
                          className="h-7 text-xs px-2"
                          onClick={() => handleDismissFailedDream(dream)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  );
                })}

                {/* Pending dreams */}
                {pendingDreams.map((dream, index) => {
                  const faces = getFacesForDream(dream.face_ids);
                  return (
                    <div 
                      key={dream.id} 
                      className="bg-primary/10 border border-primary/30 rounded-lg p-3"
                    >
                      <div className="flex items-start gap-2">
                        <div className="relative">
                          <Loader2 className="h-4 w-4 text-primary animate-spin" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">
                            #{pendingDreams.length - index} Generating...
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {dream.title || dream.description?.substring(0, 40) + "..."}
                          </p>
                          
                          {/* Show faces if any */}
                          {faces.length > 0 && (
                            <div className="flex items-center gap-1 mt-2">
                              <User className="h-3 w-3 text-muted-foreground" />
                              <div className="flex -space-x-2">
                                {faces.map((face, fIdx) => (
                                  <div 
                                    key={face.id}
                                    className="relative"
                                    title={face.face_name || `Face ${fIdx + 1}`}
                                  >
                                    <img 
                                      src={face.face_image_url} 
                                      alt={face.face_name || `Face ${fIdx + 1}`}
                                      className="h-6 w-6 rounded-full border-2 border-card object-cover"
                                    />
                                    <span className="absolute -bottom-1 -right-1 bg-primary text-[8px] text-primary-foreground rounded-full h-3 w-3 flex items-center justify-center font-bold">
                                      {fIdx + 1}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          onClick={() => setIsExpanded(!isExpanded)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className={`relative rounded-full shadow-lg flex items-center gap-2 px-4 py-3 ${
            failedDreams.length > 0 
              ? "bg-gradient-to-r from-destructive to-destructive/80 text-destructive-foreground"
              : "bg-gradient-to-r from-primary to-accent text-primary-foreground"
          }`}
        >
          {/* Animated background glow */}
          <motion.div
            className={`absolute inset-0 rounded-full blur-md ${
              failedDreams.length > 0 
                ? "bg-gradient-to-r from-destructive/50 to-destructive/30"
                : "bg-gradient-to-r from-primary/50 to-accent/50"
            }`}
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
              {failedDreams.length > 0 ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <Sparkles className="h-3 w-3 text-yellow-300 absolute -top-1 -right-1 animate-pulse" />
                </>
              )}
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
                      {failedDreams.length > 0 
                        ? `${failedDreams.length} failed` 
                        : pendingDreams.length === 1 
                          ? "Creating dream..." 
                          : `Creating ${pendingDreams.length} dreams...`}
                    </span>
                    <span className="text-xs opacity-80">
                      {failedDreams.length > 0 
                        ? "Tap to retry"
                        : (pendingDreams[0]?.title?.substring(0, 20) || "Processing") + 
                          ((pendingDreams[0]?.title?.length || 0) > 20 ? "..." : "")}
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
                  {totalCount}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          {/* Badge for multiple items */}
          {!isExpanded && totalCount > 1 && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className={`absolute -top-1 -right-1 text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center ${
                failedDreams.length > 0 
                  ? "bg-yellow-400 text-yellow-900"
                  : "bg-yellow-400 text-yellow-900"
              }`}
            >
              {totalCount}
            </motion.div>
          )}
        </motion.button>
      </motion.div>
    </AnimatePresence>
  );
};