import { motion } from "framer-motion";
import { Film, Moon, Play, ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HorizontalScroll } from "@/components/ui/horizontal-scroll";
import { format, startOfWeek, endOfWeek, subWeeks, isSameWeek, isAfter } from "date-fns";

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
  weeksToShow?: number;
}

export const WeeklyDreamTimeline = ({
  dreams,
  weeklyRecaps,
  onWatchRecap,
  onWatchDream,
  weeksToShow = 12,
}: WeeklyDreamTimelineProps) => {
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

    // Find recap for this week
    const weekRecap = weeklyRecaps.find((recap) => {
      const recapWeekStart = new Date(recap.week_start);
      return isSameWeek(recapWeekStart, weekStart, { weekStartsOn: 1 }) && recap.status === "completed";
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
        <p className="text-sm text-white/50">Last {weeksToShow} weeks</p>
      </div>

      <HorizontalScroll className="pb-4">
        <div className="flex gap-4">
          {weeks.map((week, index) => {
            const isCurrentWeek = index === 0;
            const hasDreams = week.dreams.length > 0;
            const hasRecap = !!week.recap;
            const thumbnail = week.dreams.find((d) => d.ai_image_url)?.ai_image_url;

            return (
              <motion.div
                key={week.weekStart.toISOString()}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
                className="flex-shrink-0 w-44"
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
                    {hasRecap ? (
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
                        <div className="absolute top-2 left-2 bg-primary/90 px-2 py-0.5 rounded text-xs font-medium">
                          Recap
                        </div>
                      </div>
                    ) : hasDreams ? (
                      <div className="w-full h-full">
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
                    <p className="text-xs text-white/70">
                      {hasDreams ? (
                        <span className="text-primary">{week.dreams.length} dream{week.dreams.length !== 1 ? "s" : ""}</span>
                      ) : (
                        <span className="text-white/40">No dreams logged</span>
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
