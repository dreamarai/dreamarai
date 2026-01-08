import { useState } from "react";
import { motion } from "framer-motion";
import { Film, Moon, Play, Loader2, Sparkles, Crown } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HorizontalScroll } from "@/components/ui/horizontal-scroll";
import { format, startOfWeek, endOfWeek, subWeeks, isSameWeek } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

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
  const { toast } = useToast();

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

    // Find dreams in this week
    const weekDreams = dreams.filter((dream) => {
      const dreamDate = new Date(dream.created_at);
      return isSameWeek(dreamDate, weekStart, { weekStartsOn: 1 });
    });

    // Find recap for this week (any status) - use exact date string comparison
    const weekStartStr = format(weekStart, "yyyy-MM-dd");
    const weekRecap = weeklyRecaps.find((recap) => {
      // Compare as strings to avoid timezone issues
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
          Weekly Dream Timeline
        </h2>
        <div className="flex items-center gap-2 text-sm text-white/50">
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
            const hasCompletedRecap = week.recap?.status === "completed";
            const isGenerating = generatingWeek === format(week.weekStart, "yyyy-MM-dd") || week.recap?.status === "processing";
            const thumbnail = week.dreams.find((d) => d.ai_image_url)?.ai_image_url;
            const dreamsWithImages = week.dreams.filter((d) => d.ai_image_url).length;
            const canGenerate = isUltra && dreamsWithImages >= 3 && !hasCompletedRecap && !isGenerating;

            return (
              <motion.div
                key={week.weekStart.toISOString()}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
                className="flex-shrink-0 w-48"
              >
                <Card
                  className={`
                    overflow-hidden transition-all
                    ${isCurrentWeek ? "border-primary/50 bg-primary/10" : "border-white/10 bg-white/5"}
                    ${hasDreams ? "hover:border-primary/40" : "opacity-60"}
                  `}
                >
                  {/* Week Visual */}
                  <div className="relative aspect-video">
                    {hasCompletedRecap ? (
                      <div
                        className="w-full h-full cursor-pointer group"
                        onClick={() => week.recap && onWatchRecap(week.recap)}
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
                        {canGenerate && (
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
                    <p className="text-xs">
                      {hasDreams ? (
                        <span className="text-primary">{week.dreams.length} dream{week.dreams.length !== 1 ? "s" : ""}</span>
                      ) : (
                        <span className="text-white/40">No dreams logged</span>
                      )}
                      {hasDreams && !hasCompletedRecap && dreamsWithImages >= 3 && (
                        <span className="text-white/40"> • Ready for recap</span>
                      )}
                    </p>
                  </div>

                  {/* Dream thumbnails preview */}
                  {hasDreams && week.dreams.length > 1 && (
                    <div className="px-3 pb-3 flex gap-1">
                      {week.dreams.slice(0, 4).map((dream) => (
                        <div
                          key={dream.id}
                          className="w-8 h-8 rounded overflow-hidden cursor-pointer hover:ring-1 hover:ring-primary/50 transition-all"
                          onClick={() => onWatchDream(dream)}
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
                        </div>
                      ))}
                      {week.dreams.length > 4 && (
                        <div className="w-8 h-8 rounded bg-white/10 flex items-center justify-center text-xs text-white/50">
                          +{week.dreams.length - 4}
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
    </section>
  );
};
