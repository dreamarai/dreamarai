import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Check, Film, Play, Loader2, Sparkles, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  const { toast } = useToast();

  const isSelecting = selectedDreams.size > 0;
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

      // Check free video credits for Ultra users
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

      const { data, error } = await supabase.functions.invoke("generate-story-arc-video", {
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
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-2xl bg-background/95 backdrop-blur-xl border-white/10 p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-4 border-b border-white/10">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-xl font-bold flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                Week of {format(weekStart, "MMM d, yyyy")}
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {format(weekStart, "MMM d")} – {format(weekEnd, "MMM d")} • {dreams.length} dream{dreams.length !== 1 ? "s" : ""}
              </p>
            </div>
            <Button variant="ghost" size="icon" onClick={handleClose} className="text-muted-foreground">
              <X className="h-5 w-5" />
            </Button>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-6">
          {/* Existing Recap Banner */}
          {recapIsValid && recap && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl bg-gradient-to-r from-primary/20 via-accent/10 to-primary/20 border border-primary/30 p-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-primary/30 border border-primary/50">
                    <Film className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h4 className="font-semibold">Weekly Recap Ready</h4>
                    <p className="text-sm text-muted-foreground">Watch your cinematic dream movie</p>
                  </div>
                </div>
                <Button 
                  onClick={() => {
                    onWatchRecap(recap);
                    handleClose();
                  }}
                  className="bg-primary hover:bg-primary/90 gap-2"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Watch
                </Button>
              </div>
            </motion.div>
          )}

          {/* Generate Recap CTA */}
          {canGenerate && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl bg-gradient-to-r from-accent/20 via-primary/10 to-accent/20 border border-accent/30 p-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-accent/30 border border-accent/50">
                    <Sparkles className="h-5 w-5 text-accent" />
                  </div>
                  <div>
                    <h4 className="font-semibold">Generate Weekly Recap</h4>
                    <p className="text-sm text-muted-foreground">{dreamsWithImages} dreams with images ready</p>
                  </div>
                </div>
                <Button 
                  onClick={() => onGenerateRecap(weekStart, dreamsWithImages)}
                  disabled={isGenerating}
                  className="bg-accent hover:bg-accent/90 gap-2"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Generate
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}

          {/* Selection Controls */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold">Dreams this week</h3>
              <p className="text-sm text-muted-foreground">
                {isSelecting 
                  ? `${selectedDreams.size} selected – tap dreams to add/remove` 
                  : "Tap dreams to select for stitching"
                }
              </p>
            </div>
            {isSelecting && (
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSelection}
                  className="text-muted-foreground"
                >
                  Clear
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
                      Create Reel ({selectedDreams.size})
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>

          {/* Dreams Grid */}
          <ScrollArea className="max-h-[400px]">
            {dreams.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <p>No dreams logged this week</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {dreams.map((dream, index) => {
                  const isSelected = selectedDreams.has(dream.id);
                  return (
                    <motion.div
                      key={dream.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: index * 0.05 }}
                      className={`
                        relative rounded-xl overflow-hidden cursor-pointer group transition-all
                        ${isSelected 
                          ? "ring-2 ring-primary ring-offset-2 ring-offset-background" 
                          : "hover:ring-1 hover:ring-white/30"
                        }
                      `}
                      onClick={() => toggleDreamSelection(dream.id)}
                    >
                      {/* Thumbnail */}
                      <div className="aspect-video relative">
                        {dream.ai_image_url ? (
                          <img
                            src={dream.ai_image_url}
                            alt={dream.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                            <span className="text-3xl">🌙</span>
                          </div>
                        )}
                        
                        {/* Selection overlay */}
                        <div className={`
                          absolute inset-0 transition-opacity flex items-center justify-center
                          ${isSelected ? "bg-primary/40" : "bg-black/0 group-hover:bg-black/30"}
                        `}>
                          {isSelected && (
                            <motion.div
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              className="bg-primary rounded-full p-1"
                            >
                              <Check className="h-5 w-5 text-primary-foreground" />
                            </motion.div>
                          )}
                        </div>

                        {/* Video badge */}
                        {dream.ai_video_url && (
                          <div className="absolute top-2 right-2 bg-primary/80 px-2 py-0.5 rounded text-xs">
                            Video
                          </div>
                        )}
                      </div>

                      {/* Dream info */}
                      <div className="p-2 bg-card/80 backdrop-blur-sm">
                        <h4 className="font-medium text-sm truncate">{dream.title}</h4>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(dream.created_at), "EEE, MMM d")}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
};
