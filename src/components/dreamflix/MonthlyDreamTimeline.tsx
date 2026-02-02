import { useState } from "react";
import { motion } from "framer-motion";
import { Film, Moon, Play, Loader2, Sparkles, Crown, Check, X, Calendar } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HorizontalScroll } from "@/components/ui/horizontal-scroll";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { getVideoPriceForTier, STRIPE_PRICES } from "@/lib/pricing";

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

interface MonthlyRecap {
  id: string;
  video_url: string | null;
  audio_url: string | null;
  narrative: string | null;
  status: string;
  month_start: string;
  created_at: string;
  dream_ids?: string[];
}

interface MonthData {
  monthStart: Date;
  monthEnd: Date;
  dreams: Dream[];
  recap: MonthlyRecap | null;
}

interface MonthlyDreamTimelineProps {
  dreams: Dream[];
  monthlyRecaps: MonthlyRecap[];
  onWatchRecap: (recap: MonthlyRecap) => void;
  onWatchDream: (dream: Dream) => void;
  onRecapGenerated?: (recap: MonthlyRecap) => void;
  isUltra?: boolean;
  monthsToShow?: number;
}

export const MonthlyDreamTimeline = ({
  dreams,
  monthlyRecaps,
  onWatchRecap,
  onWatchDream,
  onRecapGenerated,
  isUltra = false,
  monthsToShow = 12,
}: MonthlyDreamTimelineProps) => {
  const [generatingMonth, setGeneratingMonth] = useState<string | null>(null);
  const { toast } = useToast();

  const handleGenerateRecap = async (monthStart: Date, dreamCount: number) => {
    if (!isUltra) {
      toast({
        title: "Ultra Feature",
        description: "Monthly recap videos are available for Ultra subscribers.",
        variant: "destructive",
      });
      return;
    }

    if (dreamCount < 3) {
      toast({
        title: "Not enough dreams",
        description: "You need at least 3 dreams with images this month to generate a recap.",
        variant: "destructive",
      });
      return;
    }

    const monthStartStr = format(monthStart, "yyyy-MM-dd");
    setGeneratingMonth(monthStartStr);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      toast({
        title: "Generating recap...",
        description: `Creating your cinematic movie for ${format(monthStart, "MMMM yyyy")}. This takes 3-5 minutes.`,
      });

      const { data, error } = await supabase.functions.invoke("generate-monthly-recap", {
        body: { userId: user.id, monthStart: monthStartStr },
      });

      if (error) throw error;

      // Poll for completion
      const pollInterval = setInterval(async () => {
        const { data: recaps } = await supabase
          .from("monthly_recaps")
          .select("*")
          .eq("user_id", user.id)
          .eq("month_start", monthStartStr)
          .maybeSingle();

        if (recaps?.status === "completed") {
          clearInterval(pollInterval);
          setGeneratingMonth(null);
          toast({
            title: "Recap ready! 🎬",
            description: `Your movie for ${format(monthStart, "MMMM yyyy")} is ready to watch.`,
          });
          onRecapGenerated?.(recaps);
        } else if (recaps?.status === "failed" || recaps?.status === "insufficient_dreams") {
          clearInterval(pollInterval);
          setGeneratingMonth(null);
          toast({
            title: "Generation failed",
            description: recaps?.narrative || "Unable to generate recap. Please try again.",
            variant: "destructive",
          });
        }
      }, 5000);

      // Timeout after 5 minutes
      setTimeout(() => {
        clearInterval(pollInterval);
        if (generatingMonth === monthStartStr) {
          setGeneratingMonth(null);
        }
      }, 300000);
    } catch (error) {
      console.error("Error generating recap:", error);
      setGeneratingMonth(null);
      toast({
        title: "Error",
        description: "Failed to start recap generation. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Generate month data for the last N months
  const generateMonthData = (): MonthData[] => {
    const months: MonthData[] = [];
    const today = new Date();

    for (let i = 0; i < monthsToShow; i++) {
      const monthStart = startOfMonth(subMonths(today, i));
      const monthEnd = endOfMonth(monthStart);

      // Filter dreams for this month
      const monthDreams = dreams.filter((dream) => {
        const dreamDate = new Date(dream.created_at);
        return dreamDate >= monthStart && dreamDate <= monthEnd;
      });

      // Find recap for this month
      const monthStartStr = format(monthStart, "yyyy-MM-dd");
      const recap = monthlyRecaps.find((r) => r.month_start.startsWith(monthStartStr.slice(0, 7)));

      months.push({
        monthStart,
        monthEnd,
        dreams: monthDreams,
        recap: recap || null,
      });
    }

    return months;
  };

  const monthData = generateMonthData();
  const monthsWithContent = monthData.filter((m) => m.dreams.length > 0);

  if (monthsWithContent.length === 0) {
    return null;
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Calendar className="h-5 w-5 text-primary" />
          Monthly Highlight Reel
        </h2>
      </div>

      <HorizontalScroll className="pb-2" gap="gap-4">
        {monthsWithContent.map((month, index) => {
          const monthKey = format(month.monthStart, "yyyy-MM-dd");
          const isGenerating = generatingMonth === monthKey;
          const hasRecap = month.recap?.status === "completed";
          const dreamsWithImages = month.dreams.filter((d) => d.ai_image_url).length;
          const canGenerate = isUltra && dreamsWithImages >= 3;

          return (
            <motion.div
              key={monthKey}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className="flex-shrink-0 w-64"
            >
              <Card className="bg-white/5 border-white/10 overflow-hidden hover:border-primary/50 transition-colors">
                {/* Thumbnail Grid */}
                <div className="relative aspect-video">
                  {month.dreams.slice(0, 4).length > 0 ? (
                    <div className="grid grid-cols-2 gap-0.5 h-full">
                      {month.dreams.slice(0, 4).map((dream, idx) => (
                        <div key={dream.id} className="relative overflow-hidden">
                          {dream.ai_image_url ? (
                            <img
                              src={dream.ai_image_url}
                              alt={dream.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                              <Moon className="h-4 w-4 text-white/30" />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                      <Moon className="h-8 w-8 text-white/30" />
                    </div>
                  )}

                  {/* Status Overlay */}
                  {hasRecap && (
                    <div
                      className="absolute inset-0 bg-black/40 flex items-center justify-center cursor-pointer group"
                      onClick={() => onWatchRecap(month.recap!)}
                    >
                      <div className="bg-white/20 backdrop-blur-sm rounded-full p-3 group-hover:bg-white/30 transition-colors">
                        <Play className="h-6 w-6 text-white fill-white" />
                      </div>
                    </div>
                  )}

                  {isGenerating && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                      <Loader2 className="h-8 w-8 text-primary animate-spin" />
                    </div>
                  )}

                  {/* Month Badge */}
                  <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded text-xs">
                    {format(month.monthStart, "MMM yyyy")}
                  </div>

                  {/* Dream Count */}
                  <div className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded text-xs">
                    {month.dreams.length} dreams
                  </div>
                </div>

                {/* Card Footer */}
                <div className="p-3 space-y-2">
                  <h4 className="font-medium text-sm truncate">
                    {format(month.monthStart, "MMMM yyyy")}
                  </h4>

                  {hasRecap ? (
                    <Button
                      size="sm"
                      className="w-full bg-primary/20 hover:bg-primary/30 text-primary"
                      onClick={() => onWatchRecap(month.recap!)}
                    >
                      <Play className="h-4 w-4 mr-2 fill-current" />
                      Watch Recap
                    </Button>
                  ) : canGenerate && !isGenerating ? (
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => handleGenerateRecap(month.monthStart, dreamsWithImages)}
                    >
                      <Film className="h-4 w-4 mr-2" />
                      Generate Recap
                    </Button>
                  ) : isGenerating ? (
                    <Button size="sm" className="w-full" disabled>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </Button>
                  ) : !isUltra ? (
                    <div className="flex items-center gap-1 text-xs text-white/50">
                      <Crown className="h-3 w-3" />
                      Ultra required
                    </div>
                  ) : (
                    <div className="text-xs text-white/50">
                      Need {3 - dreamsWithImages} more dreams with images
                    </div>
                  )}
                </div>
              </Card>
            </motion.div>
          );
        })}
      </HorizontalScroll>
    </section>
  );
};
