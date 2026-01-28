import { useState } from "react";
import { motion } from "framer-motion";
import { Film, Moon, Play, Loader2, Sparkles, Crown, Check, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HorizontalScroll } from "@/components/ui/horizontal-scroll";
import { format, startOfWeek, endOfWeek, subWeeks, addDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { getVideoPriceForTier, STRIPE_PRICES } from "@/lib/pricing";
import { WeekDetailModal } from "./WeekDetailModal";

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

interface WeekData {
  weekStart: Date;
  weekEnd: Date;
  dreams: Dream[];
  recap: WeeklyRecap | null;
}

interface WeeklyDreamTimelineProps {
  dreams: Dream[];
  weeklyRecaps: WeeklyRecap[];
  onWatchRecap: (recap: WeeklyRecap) => void;
  onWatchDream: (dream: Dream) => void;
  onRecapGenerated?: (recap: WeeklyRecap) => void;
  isUltra?: boolean;
  weeksToShow?: number;
}

export const WeeklyDreamTimeline = ({
  dreams,
  weeklyRecaps,
  onWatchRecap,
  onWatchDream,
  onRecapGenerated,
  isUltra = false,
  weeksToShow = 12,
}: WeeklyDreamTimelineProps) => {
  const [generatingWeek, setGeneratingWeek] = useState<string | null>(null);
  const [selectingWeek, setSelectingWeek] = useState<string | null>(null);
  const [selectedDreams, setSelectedDreams] = useState<Set<string>>(new Set());
  const [stitching, setStitching] = useState(false);
  const [detailModalWeek, setDetailModalWeek] = useState<WeekData | null>(null);
  const { toast } = useToast();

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

  const startSelection = (weekKey: string) => {
    setSelectingWeek(weekKey);
    setSelectedDreams(new Set());
  };

  const cancelSelection = () => {
    setSelectingWeek(null);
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
    const dreamsWithImages = selectedDreamObjects.filter((d) => d.ai_image_url);

    if (dreamsWithImages.length === 0) {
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
            cancelSelection();
            return;
          }
        }
      }

      const { data, error } = await supabase.functions.invoke("generate-story-arc-video", {
        body: {
          userId: user.id,
          dreamIds,
        arcName: `Dream Reel`,
        duration: 10,
      },
    });

      if (error) throw error;

      toast({
        title: "Dream Reel created! 🎬",
        description: "Your dream reel is ready.",
      });

      cancelSelection();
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

  const handleGenerateRecap = async (weekStart: Date, dreamCount: number) => {
    if (!isUltra) {
      toast({
        title: "Ultra Feature",
        description: "Weekly recap videos are available for Ultra subscribers.",
        variant: "destructive",
      });
      return;
    }

    if (dreamCount < 3) {
      toast({
        title: "Not enough dreams",
        description: "You need at least 3 dreams with images this week to generate a recap.",
        variant: "destructive",
      });
      return;
    }

    const weekStartStr = format(weekStart, "yyyy-MM-dd");
    setGeneratingWeek(weekStartStr);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      toast({
        title: "Generating recap...",
        description: `Creating your movie for week of ${format(weekStart, "MMM d")}. This takes 1-2 minutes.`,
      });

      const { data, error } = await supabase.functions.invoke("generate-weekly-recap", {
        body: { userId: user.id, weekStart: weekStartStr },
      });

      if (error) throw error;

      // Poll for completion
      const pollInterval = setInterval(async () => {
        const { data: recaps } = await supabase
          .from("weekly_recaps")
          .select("*")
          .eq("user_id", user.id)
          .eq("week_start", weekStartStr)
          .single();

        if (recaps?.status === "completed") {
          clearInterval(pollInterval);
          setGeneratingWeek(null);
          toast({
            title: "Recap ready! 🎬",
            description: `Your movie for week of ${format(weekStart, "MMM d")} is ready to watch.`,
          });
          onRecapGenerated?.(recaps);
        } else if (recaps?.status === "failed" || recaps?.status === "insufficient_dreams") {
          clearInterval(pollInterval);
          setGeneratingWeek(null);
          toast({
            title: "Generation failed",
            description: recaps?.narrative || "Unable to generate recap. Please try again.",
            variant: "destructive",
          });
        }
      }, 5000);

      // Timeout after 3 minutes
      setTimeout(() => {
        if (generatingWeek === weekStartStr) {
          setGeneratingWeek(null);
          toast({
            title: "Still processing",
            description: "Your recap is taking longer than expected. Check back shortly.",
          });
        }
      }, 180000);
    } catch (error) {
      console.error("Error generating recap:", error);
      setGeneratingWeek(null);
      toast({
        title: "Error",
        description: "Failed to start recap generation. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Build week-by-week data going back from current week
  const weeks: WeekData[] = [];
  const today = new Date();

  for (let i = 0; i < weeksToShow; i++) {
    const weekStart = startOfWeek(subWeeks(today, i), { weekStartsOn: 1 }); // Monday start
    const weekEnd = endOfWeek(subWeeks(today, i), { weekStartsOn: 1 });

    // Use YYYY-MM-DD string comparisons to avoid timezone shifting issues
    // (created_at comes from backend as UTC; Date() conversion can push it into a different local day)
    const weekStartStr = format(weekStart, "yyyy-MM-dd");
    const nextWeekStartStr = format(addDays(weekStart, 7), "yyyy-MM-dd");

    // Find dreams in this week (UTC date-part based)
    const weekDreams = dreams.filter((dream) => {
      const dreamDateStr = dream.created_at.slice(0, 10);
      return dreamDateStr >= weekStartStr && dreamDateStr < nextWeekStartStr;
    });

    // Find recap for this week (any status) - use exact date string comparison
    const weekRecap = weeklyRecaps.find((recap) => {
      const recapWeekStartStr = recap.week_start.split("T")[0];
      return recapWeekStartStr === weekStartStr;
    });

    weeks.push({
      weekStart,
      weekEnd,
      dreams: weekDreams,
      recap: weekRecap || null,
    });
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Film className="h-5 w-5 text-primary" />
          Weekly Highlight Reel
        </h2>
        <div className="flex items-center gap-2 text-sm text-white/50">
          {selectingWeek && (
            <div className="flex items-center gap-2 mr-4">
              <span className="text-primary">{selectedDreams.size} selected</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={cancelSelection}
                className="text-white/60 hover:text-white h-7 px-2"
              >
                <X className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                onClick={handleStitchSelected}
                disabled={selectedDreams.size < 2 || stitching}
                className="bg-primary hover:bg-primary/90 h-7 gap-1"
              >
                {stitching ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Film className="h-3 w-3" />
                    Create Dream Reel
                  </>
                )}
              </Button>
            </div>
          )}
          {isUltra && (
            <span className="flex items-center gap-1 text-amber-400 text-xs">
              <Crown className="h-3 w-3" />
              Ultra
            </span>
          )}
          <span>Last {weeksToShow} weeks</span>
        </div>
      </div>

      <HorizontalScroll className="pb-4">
        <div className="flex gap-4">
          {weeks.map((week, index) => {
            const isCurrentWeek = index === 0;
            const hasDreams = week.dreams.length > 0;
            const recapCompleted = week.recap?.status === "completed";
            const weekKey = format(week.weekStart, "yyyy-MM-dd");
            const isGenerating = generatingWeek === weekKey || week.recap?.status === "processing";
            
            // For completed recaps, use dreams from the recap's dream_ids, BUT only if they truly belong to this week.
            // (Defensive: prevents a bad recap record from showing an old dream/video as the "current week" thumbnail.)
            const recapDreamIds = week.recap?.dream_ids || [];
            const recapDreamsRaw = recapCompleted && recapDreamIds.length > 0
              ? dreams.filter(d => recapDreamIds.includes(d.id))
              : [];
            const nextWeekKey = format(addDays(week.weekStart, 7), "yyyy-MM-dd");
            const recapDreams = recapDreamsRaw.length > 0
              ? recapDreamsRaw.filter((d) => {
                  const day = d.created_at.slice(0, 10);
                  return day >= weekKey && day < nextWeekKey;
                })
              : [];
            const recapIsValid = recapCompleted && recapDreamIds.length > 0 && recapDreams.length > 0;
            const recapDreamsSafe = recapIsValid ? recapDreams : week.dreams;
            
            // Sort by created_at descending to get the LATEST dream's image as thumbnail
            const sortedWeekDreams = [...week.dreams].sort((a, b) => 
              new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            );
            const sortedRecapDreams = [...recapDreamsSafe].sort((a, b) => 
              new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            );
            
            const thumbnail = sortedRecapDreams.find((d) => d.ai_image_url)?.ai_image_url 
              || sortedWeekDreams.find((d) => d.ai_image_url)?.ai_image_url;
            const dreamsWithImages = week.dreams.filter((d) => d.ai_image_url).length;
            const canGenerate = isUltra && dreamsWithImages >= 3 && !recapIsValid && !isGenerating;
            const isSelecting = selectingWeek === weekKey;

            return (
              <motion.div
                key={week.weekStart.toISOString()}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
                className="flex-shrink-0 w-48"
              >
                <Card
                  onClick={() => hasDreams && setDetailModalWeek(week)}
                  className={`
                    overflow-hidden transition-all cursor-pointer
                    ${isCurrentWeek ? "border-primary/50 bg-primary/10" : "border-white/10 bg-white/5"}
                    ${hasDreams ? "hover:border-primary/40" : "opacity-60 cursor-default"}
                    ${isSelecting ? "ring-2 ring-primary/50" : ""}
                  `}
                >
                  {/* Week Visual */}
                  <div className="relative aspect-video">
                    {recapIsValid ? (
                      <div
                        className="w-full h-full cursor-pointer group"
                      >
                        {thumbnail ? (
                          <img
                            src={thumbnail}
                            alt={`Week of ${format(week.weekStart, "MMM d")}`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-primary/30 to-accent/30" />
                        )}
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="bg-white/20 backdrop-blur-sm rounded-full p-2">
                            <Play className="h-5 w-5 text-white fill-white" />
                          </div>
                        </div>
                        <div className="absolute top-2 left-2 bg-primary/90 px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1">
                          <Film className="h-3 w-3" />
                          Recap
                        </div>
                      </div>
                    ) : isGenerating ? (
                      <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex flex-col items-center justify-center">
                        <Loader2 className="h-8 w-8 text-primary animate-spin mb-2" />
                        <span className="text-xs text-white/60">Generating...</span>
                      </div>
                    ) : hasDreams ? (
                      <div className="w-full h-full relative group">
                        {thumbnail ? (
                          <img
                            src={thumbnail}
                            alt={`Week of ${format(week.weekStart, "MMM d")}`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-accent/20 to-primary/20 flex items-center justify-center">
                            <Moon className="h-8 w-8 text-white/30" />
                          </div>
                        )}
                        {/* Generate button overlay */}
                        {canGenerate && !isSelecting && (
                          <div
                            className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            onClick={() => handleGenerateRecap(week.weekStart, dreamsWithImages)}
                          >
                            <Sparkles className="h-6 w-6 text-primary mb-1" />
                            <span className="text-xs text-white font-medium">Generate Recap</span>
                          </div>
                        )}
                        {!isUltra && dreamsWithImages >= 3 && (
                          <div className="absolute top-2 right-2 bg-amber-500/80 p-1 rounded">
                            <Crown className="h-3 w-3 text-white" />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-white/5 to-white/10 flex flex-col items-center justify-center">
                        <Moon className="h-8 w-8 text-white/20 mb-1" />
                        <span className="text-xs text-white/30">No dreams</span>
                      </div>
                    )}
                  </div>

                  {/* Week Info */}
                  <div className="p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-sm">
                        {isCurrentWeek ? "This Week" : format(week.weekStart, "MMM d")}
                      </h4>
                      {isCurrentWeek && (
                        <span className="text-[10px] bg-primary/30 text-primary px-1.5 py-0.5 rounded">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/50">
                      {format(week.weekStart, "MMM d")} – {format(week.weekEnd, "MMM d")}
                    </p>
                    <div className="flex items-center justify-between">
                      <p className="text-xs">
                        {hasDreams ? (
                          <span className="text-primary">{week.dreams.length} dream{week.dreams.length !== 1 ? "s" : ""}</span>
                        ) : (
                          <span className="text-white/40">No dreams logged</span>
                        )}
                      </p>
                      {hasDreams && week.dreams.length >= 2 && !isSelecting && isUltra && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => startSelection(weekKey)}
                          className="h-6 px-2 text-xs text-accent hover:text-accent"
                        >
                          <Film className="h-3 w-3 mr-1" />
                          Stitch
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Dream thumbnails preview with selection */}
                  {hasDreams && week.dreams.length > 0 && (
                    <div className="px-3 pb-3 flex gap-1 flex-wrap">
                      {week.dreams.slice(0, 6).map((dream) => {
                        const isSelected = selectedDreams.has(dream.id);
                        return (
                          <div
                            key={dream.id}
                            className={`
                              w-8 h-8 rounded overflow-hidden cursor-pointer relative transition-all
                              ${isSelecting 
                                ? isSelected 
                                  ? "ring-2 ring-primary" 
                                  : "hover:ring-1 hover:ring-white/50"
                                : "hover:ring-1 hover:ring-primary/50"
                              }
                            `}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isSelecting) {
                                toggleDreamSelection(dream.id);
                              } else {
                                onWatchDream(dream);
                              }
                            }}
                          >
                            {dream.ai_image_url ? (
                              <img
                                src={dream.ai_image_url}
                                alt={dream.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-white/10 flex items-center justify-center text-xs">
                                🌙
                              </div>
                            )}
                            {isSelecting && isSelected && (
                              <div className="absolute inset-0 bg-primary/50 flex items-center justify-center">
                                <Check className="h-4 w-4 text-white" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {week.dreams.length > 6 && (
                        <div className="w-8 h-8 rounded bg-white/10 flex items-center justify-center text-xs text-white/50">
                          +{week.dreams.length - 6}
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              </motion.div>
            );
          })}
        </div>
      </HorizontalScroll>

      {/* Week Detail Modal */}
      {detailModalWeek && (
        <WeekDetailModal
          open={!!detailModalWeek}
          onClose={() => setDetailModalWeek(null)}
          weekStart={detailModalWeek.weekStart}
          weekEnd={detailModalWeek.weekEnd}
          dreams={detailModalWeek.dreams}
          recap={detailModalWeek.recap}
          recapIsValid={
            detailModalWeek.recap?.status === "completed" &&
            (detailModalWeek.recap?.dream_ids?.length ?? 0) > 0 &&
            detailModalWeek.dreams.length > 0
          }
          isUltra={isUltra}
          onWatchRecap={onWatchRecap}
          onWatchDream={onWatchDream}
          onGenerateRecap={handleGenerateRecap}
          isGenerating={generatingWeek === format(detailModalWeek.weekStart, "yyyy-MM-dd")}
        />
      )}
    </section>
  );
};
