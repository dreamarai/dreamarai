import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Play, Plus, Clock, Film, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { HorizontalScroll } from "@/components/ui/horizontal-scroll";
import { format } from "date-fns";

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

interface ContinueWatchingProps {
  dreams: Dream[];
  weeklyRecaps?: WeeklyRecap[];
  onWatch: (dream: Dream) => void;
  onWatchWeeklyRecap?: (recap: WeeklyRecap) => void;
  onGenerate: () => void;
  lucidPrimingSlot?: React.ReactNode;
}

export const ContinueWatching = ({ 
  dreams, 
  weeklyRecaps = [], 
  onWatch, 
  onWatchWeeklyRecap,
  onGenerate,
  lucidPrimingSlot 
}: ContinueWatchingProps) => {
  const navigate = useNavigate();
  const recentDreams = dreams.slice(0, 5);
  const latestDream = dreams[0];

  const isRecapValidForWeek = (recap: WeeklyRecap) => {
    const ids = recap.dream_ids;
    if (!ids || ids.length === 0) return true; // can't validate

    const weekStart = recap.week_start.slice(0, 10);
    const weekStartDate = new Date(`${weekStart}T00:00:00.000Z`);
    const weekEndDate = new Date(weekStartDate);
    weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 7);
    const weekEnd = weekEndDate.toISOString().slice(0, 10);

    const byId = new Map(dreams.map((d) => [d.id, d] as const));
    const recapDreams = ids.map((id) => byId.get(id)).filter(Boolean) as Dream[];
    if (recapDreams.length === 0) return false;

    return recapDreams.every((d) => {
      const day = d.created_at.slice(0, 10);
      return day >= weekStart && day < weekEnd;
    });
  };

  const latestRecap = [...weeklyRecaps]
    .filter((r) => r.status === "completed")
    .sort((a, b) => (b.week_start.slice(0, 10)).localeCompare(a.week_start.slice(0, 10)))
    .find(isRecapValidForWeek);

  if (dreams.length === 0) {
    return (
      <section>
        <h2 className="text-xl font-semibold mb-4">Continue Your Dream Tonight</h2>
        <Card className="bg-white/5 border-white/10 p-8 text-center">
          <p className="text-white/60 mb-4">No dreams recorded yet. Start your DreamFlix journey!</p>
          <Button onClick={() => navigate("/journal")} className="bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4 mr-2" />
            Record Your First Dream
          </Button>
        </Card>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* Weekly Recap Banner */}
      {latestRecap && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-primary/30 via-accent/20 to-primary/30 border border-primary/30"
        >
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAwIDEwIEwgNDAgMTAgTSAxMCAwIEwgMTAgNDAgTSAwIDIwIEwgNDAgMjAgTSAyMCAwIEwgMjAgNDAgTSAwIDMwIEwgNDAgMzAgTSAzMCAwIEwgMzAgNDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAzKSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-50" />
          <div className="relative p-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-primary/30 border border-primary/50">
                <Film className="h-6 w-6 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span className="text-xs uppercase tracking-wider text-primary font-medium">Weekly Recap Ready</span>
                </div>
                <h3 className="text-lg font-semibold">Your DreamFlix Movie</h3>
                <p className="text-sm text-muted-foreground">Week of {format(new Date(latestRecap.week_start), "MMM d, yyyy")}</p>
              </div>
            </div>
            <Button 
              onClick={() => onWatchWeeklyRecap?.(latestRecap)}
              className="bg-white text-black hover:bg-white/90 gap-2"
            >
              <Play className="h-4 w-4 fill-current" />
              Watch Now
            </Button>
          </div>
        </motion.div>
      )}

      {/* Section Header - Netflix Style */}
      <h2 className="text-xl font-semibold text-foreground">Continue Dreaming…</h2>

      {/* Hero - Latest Dream */}
      {latestDream && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl overflow-hidden bg-white/5 border border-white/10"
        >
          {/* Image - Full visibility */}
          <div className="relative aspect-video">
            {latestDream.ai_image_url ? (
              <img 
                src={latestDream.ai_image_url} 
                alt={latestDream.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary/30 to-accent/30 flex items-center justify-center">
                <span className="text-6xl">🌙</span>
              </div>
            )}
            {/* Subtle bottom gradient for text legibility if needed */}
            <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-black/40 to-transparent" />
          </div>

          {/* Content - Below the image */}
          <div className="p-5 md:p-6 space-y-4">
            <h3 className="text-2xl md:text-3xl font-bold">{latestDream.title}</h3>
            <div className="flex flex-wrap gap-3">
              {latestDream.ai_video_url ? (
                <Button 
                  size="lg" 
                  onClick={() => onWatch(latestDream)}
                  className="bg-white text-black hover:bg-white/90"
                >
                  <Play className="h-5 w-5 mr-2 fill-current" />
                  Watch Recap
                </Button>
              ) : (
                <Button 
                  size="lg" 
                  onClick={onGenerate}
                  className="bg-primary hover:bg-primary/90"
                >
                  <Plus className="h-5 w-5 mr-2" />
                  Generate Episode
                </Button>
              )}
              <Button 
                size="lg" 
                variant="outline" 
                className="border-white/30 text-foreground hover:bg-white/10"
                onClick={() => navigate(`/dream/${latestDream.id}?from=dreamflix`)}
              >
                View Details
              </Button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Combined Section: Lucid Priming + Previously On + Previous Recaps */}
      {(lucidPrimingSlot || recentDreams.length > 1 || weeklyRecaps.filter(r => r.status === "completed").length > 1) && (
        <div className="space-y-6 pt-2">
          {/* Lucid Dream Priming */}
          {lucidPrimingSlot && (
            <div className="rounded-xl bg-white/5 border border-white/10 p-4">
              {lucidPrimingSlot}
            </div>
          )}

          {/* Previously On Your Dream Series */}
          {recentDreams.length > 1 && (
            <div>
              <h3 className="text-lg font-semibold mb-4 text-foreground">Previously On</h3>
              <HorizontalScroll className="pb-2">
                {recentDreams.slice(1).map((dream, index) => (
                  <motion.div
                    key={dream.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="flex-shrink-0 w-64 cursor-pointer group"
                    onClick={() => onWatch(dream)}
                  >
                    <Card className="bg-white/5 border-white/10 overflow-hidden hover:border-primary/50 transition-colors">
                      <div className="relative aspect-video">
                        {dream.ai_image_url ? (
                          <img 
                            src={dream.ai_image_url} 
                            alt={dream.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                            <span className="text-3xl">🌙</span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <div className="bg-white/20 backdrop-blur-sm rounded-full p-3">
                            <Play className="h-6 w-6 text-white fill-white" />
                          </div>
                        </div>
                        {dream.ai_video_url && (
                          <div className="absolute top-2 right-2 bg-primary/80 px-2 py-0.5 rounded text-xs">
                            Video
                          </div>
                        )}
                        <div className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded text-xs text-white/80">
                          {format(new Date(dream.created_at), "MMM d")}
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </HorizontalScroll>
            </div>
          )}

          {/* Previous Weekly Recaps */}
          {weeklyRecaps.filter(r => r.status === "completed").length > 1 && (
            <div>
              <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
                <Film className="h-5 w-5 text-primary" />
                Previous Weekly Recaps
              </h3>
              <HorizontalScroll className="pb-2">
              {weeklyRecaps
                  .filter(r => r.status === "completed")
                  .slice(1, 5)
                  .map((recap, index) => {
                    // Get the first dream's image as thumbnail
                    const firstDreamId = recap.dream_ids?.[0];
                    const firstDream = firstDreamId ? dreams.find(d => d.id === firstDreamId) : null;
                    const thumbnailUrl = firstDream?.ai_image_url;

                    return (
                      <motion.div
                        key={recap.id}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="flex-shrink-0 w-48 cursor-pointer group"
                        onClick={() => onWatchWeeklyRecap?.(recap)}
                      >
                        <Card className="bg-gradient-to-br from-primary/20 to-accent/20 border-primary/30 overflow-hidden hover:border-primary/50 transition-colors">
                          <div className="relative aspect-video">
                            {thumbnailUrl ? (
                              <img 
                                src={thumbnailUrl} 
                                alt={`Week of ${format(new Date(recap.week_start), "MMM d")}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/20 to-accent/20">
                                <Film className="h-10 w-10 text-primary/50" />
                              </div>
                            )}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <div className="bg-white/20 backdrop-blur-sm rounded-full p-2">
                                <Play className="h-5 w-5 text-white fill-white" />
                              </div>
                            </div>
                          </div>
                        <div className="p-3">
                          <h4 className="font-medium text-sm">Week of {format(new Date(recap.week_start), "MMM d")}</h4>
                          <p className="text-xs text-muted-foreground">{format(new Date(recap.created_at), "MMM d, yyyy")}</p>
                        </div>
                      </Card>
                    </motion.div>
                    );
                  })}
              </HorizontalScroll>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
