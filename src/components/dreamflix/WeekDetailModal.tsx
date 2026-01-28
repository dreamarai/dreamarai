import { useState } from "react";
import { motion } from "framer-motion";
import { X, Check, Film, Play, Loader2, Sparkles, Calendar, Eye, Grid3X3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { STRIPE_PRICES } from "@/lib/pricing";

interface Dream {
  id: string;
  title: string;
  description: string;
  ai_image_url: string | null;
  ai_video_url: string | null;
  tags: string[] | null;
  emotion: string | null;
  created_at: string;
}

interface WeeklyRecap {
  id: string;
  video_url: string | null;
  audio_url: string | null;
  narrative: string | null;
  status: string;
  week_start: string;
  created_at: string;
  dream_ids?: string[];
}

interface WeekDetailModalProps {
  open: boolean;
  onClose: () => void;
  weekStart: Date;
  weekEnd: Date;
  dreams: Dream[];
  recap: WeeklyRecap | null;
  recapIsValid: boolean;
  isUltra: boolean;
  onWatchRecap: (recap: WeeklyRecap) => void;
  onWatchDream: (dream: Dream) => void;
  onGenerateRecap: (weekStart: Date, dreamCount: number) => void;
  isGenerating: boolean;
}

type Mode = "select" | "view";

export const WeekDetailModal = ({
  open,
  onClose,
  weekStart,
  weekEnd,
  dreams,
  recap,
  recapIsValid,
  isUltra,
  onWatchRecap,
  onWatchDream,
  onGenerateRecap,
  isGenerating,
}: WeekDetailModalProps) => {
  const [selectedDreams, setSelectedDreams] = useState<Set<string>>(new Set());
  const [stitching, setStitching] = useState(false);
  const [mode, setMode] = useState<Mode>("select");
  const { toast } = useToast();

  const dreamsWithImages = dreams.filter((d) => d.ai_image_url).length;
  const canGenerate = isUltra && dreamsWithImages >= 3 && !recapIsValid && !isGenerating;

  const toggleDreamSelection = (dreamId: string) => {
    setSelectedDreams((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(dreamId)) {
        newSet.delete(dreamId);
      } else {
        newSet.add(dreamId);
      }
      return newSet;
    });
  };

  const clearSelection = () => {
    setSelectedDreams(new Set());
  };

  const handleDreamClick = (dream: Dream) => {
    if (mode === "select") {
      toggleDreamSelection(dream.id);
    } else {
      onWatchDream(dream);
    }
  };

  const handleStitchSelected = async () => {
    if (selectedDreams.size < 2) {
      toast({
        title: "Select at least 2 dreams",
        description: "Choose 2 or more dreams to create a dream reel.",
        variant: "destructive",
      });
      return;
    }

    const dreamIds = Array.from(selectedDreams);
    const selectedDreamObjects = dreams.filter((d) => dreamIds.includes(d.id));
    const dreamsWithImagesSelected = selectedDreamObjects.filter((d) => d.ai_image_url);

    if (dreamsWithImagesSelected.length === 0) {
      toast({
        title: "No images available",
        description: "At least one selected dream needs an image.",
        variant: "destructive",
      });
      return;
    }

    setStitching(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({ title: "Not authenticated", variant: "destructive" });
        return;
      }

      if (isUltra) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("free_videos_remaining")
          .eq("id", user.id)
          .single();

        if (profile && (profile.free_videos_remaining ?? 0) > 0) {
          await supabase
            .from("profiles")
            .update({ free_videos_remaining: (profile.free_videos_remaining ?? 0) - 1 })
            .eq("id", user.id);

          toast({
            title: "Using free video credit",
            description: `Creating dream reel from ${dreamIds.length} dreams...`,
          });
        } else {
          const priceId = isUltra ? STRIPE_PRICES.VIDEO_ULTRA : STRIPE_PRICES.VIDEO_FREE;
          const { data, error } = await supabase.functions.invoke("purchase-bolt-on", {
            body: { boltOnType: "video", dreamId: dreamIds[0], priceId },
          });
          if (error) throw error;
          if (data?.url) {
            window.open(data.url, "_blank");
            setStitching(false);
            clearSelection();
            return;
          }
        }
      }

      const { error } = await supabase.functions.invoke("generate-story-arc-video", {
        body: {
          userId: user.id,
          dreamIds,
          arcName: `Dream Reel - Week of ${format(weekStart, "MMM d")}`,
          duration: 10,
        },
      });

      if (error) throw error;

      toast({
        title: "Dream Reel created! 🎬",
        description: "Your dream reel is ready.",
      });

      clearSelection();
      onClose();
    } catch (error) {
      console.error("Dream reel error:", error);
      toast({
        title: "Failed to create dream reel",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setStitching(false);
    }
  };

  const handleClose = () => {
    clearSelection();
    setMode("select");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-lg w-[95vw] bg-background border-border p-0 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <Calendar className="h-5 w-5 text-primary" />
            <div>
              <h2 className="font-bold text-base">Week of {format(weekStart, "MMM d")}</h2>
              <p className="text-xs text-muted-foreground">
                {dreams.length} dream{dreams.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Mode Toggle */}
            <div className="flex bg-muted rounded-lg p-0.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMode("select")}
                className={`h-7 px-2 rounded-md ${mode === "select" ? "bg-background shadow-sm" : ""}`}
              >
                <Grid3X3 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMode("view")}
                className={`h-7 px-2 rounded-md ${mode === "view" ? "bg-background shadow-sm" : ""}`}
              >
                <Eye className="h-4 w-4" />
              </Button>
            </div>
            <Button variant="ghost" size="icon" onClick={handleClose} className="h-8 w-8">
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Recap Banner */}
          {recapIsValid && recap && (
            <div className="rounded-xl bg-gradient-to-r from-primary/20 to-accent/10 border border-primary/30 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Film className="h-5 w-5 text-primary shrink-0" />
                  <span className="font-medium text-sm">Weekly Recap Ready</span>
                </div>
                <Button 
                  size="sm"
                  onClick={() => {
                    onWatchRecap(recap);
                    handleClose();
                  }}
                  className="bg-primary hover:bg-primary/90 h-8 gap-1"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Watch
                </Button>
              </div>
            </div>
          )}

          {/* Generate Recap CTA */}
          {canGenerate && (
            <div className="rounded-xl bg-gradient-to-r from-accent/20 to-primary/10 border border-accent/30 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-accent shrink-0" />
                  <span className="font-medium text-sm">Generate Recap</span>
                </div>
                <Button 
                  size="sm"
                  onClick={() => onGenerateRecap(weekStart, dreamsWithImages)}
                  disabled={isGenerating}
                  className="bg-accent hover:bg-accent/90 h-8 gap-1"
                >
                  {isGenerating ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {isGenerating ? "..." : "Create"}
                </Button>
              </div>
            </div>
          )}

          {/* Mode Instructions */}
          <div className="text-center text-xs text-muted-foreground">
            {mode === "select" 
              ? `Tap to select dreams for stitching${selectedDreams.size > 0 ? ` • ${selectedDreams.size} selected` : ""}`
              : "Tap to view dream details"
            }
          </div>

          {/* Dreams Grid - Square Thumbnails */}
          {dreams.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No dreams logged this week</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {dreams.map((dream, index) => {
                const isSelected = selectedDreams.has(dream.id);
                return (
                  <motion.div
                    key={dream.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.03 }}
                    className={`
                      relative aspect-square rounded-lg overflow-hidden cursor-pointer
                      ${mode === "select" && isSelected 
                        ? "ring-2 ring-primary ring-offset-1 ring-offset-background" 
                        : ""
                      }
                    `}
                    onClick={() => handleDreamClick(dream)}
                  >
                    {/* Square Thumbnail */}
                    {dream.ai_image_url ? (
                      <img
                        src={dream.ai_image_url}
                        alt={dream.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                        <span className="text-2xl">🌙</span>
                      </div>
                    )}
                    
                    {/* Selection Overlay */}
                    {mode === "select" && (
                      <div className={`
                        absolute inset-0 transition-all flex items-center justify-center
                        ${isSelected ? "bg-primary/40" : ""}
                      `}>
                        {isSelected && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="bg-primary rounded-full p-1.5"
                          >
                            <Check className="h-4 w-4 text-primary-foreground" />
                          </motion.div>
                        )}
                      </div>
                    )}

                    {/* View Mode Overlay */}
                    {mode === "view" && (
                      <div className="absolute inset-0 bg-black/0 hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 hover:opacity-100">
                        <Eye className="h-5 w-5 text-white" />
                      </div>
                    )}

                    {/* Video Badge */}
                    {dream.ai_video_url && (
                      <div className="absolute top-1 right-1 bg-primary/90 px-1.5 py-0.5 rounded text-[10px] font-medium">
                        Video
                      </div>
                    )}

                    {/* Title Overlay */}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-1.5 pt-4">
                      <p className="text-[10px] text-white font-medium truncate leading-tight">
                        {dream.title}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer - Selection Actions */}
        {mode === "select" && selectedDreams.size > 0 && (
          <div className="shrink-0 border-t border-border p-3 flex items-center justify-between gap-2 bg-background">
            <Button
              variant="ghost"
              size="sm"
              onClick={clearSelection}
              className="text-muted-foreground"
            >
              Clear ({selectedDreams.size})
            </Button>
            <Button
              size="sm"
              onClick={handleStitchSelected}
              disabled={selectedDreams.size < 2 || stitching}
              className="bg-primary hover:bg-primary/90 gap-1"
            >
              {stitching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Film className="h-4 w-4" />
                  Create Reel
                </>
              )}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
