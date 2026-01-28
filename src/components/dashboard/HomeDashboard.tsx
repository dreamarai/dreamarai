import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Minus, Sparkles, Lightbulb, AlertCircle, Crown, Lock } from "lucide-react";
import { format, subDays, isSameDay } from "date-fns";
import { hasDashboardAccess } from "@/lib/pricing";
import { BannerAd } from "@/components/BannerAd";

interface HomeDashboardProps {
  subscriptionTier: string;
}

interface Dream {
  id: string;
  title: string;
  description: string;
  emotion: string | null;
  ai_image_url: string | null;
  created_at: string;
}

interface EmotionStreak {
  count: number;
  trend: "up" | "down" | "stable";
}

// Updated emotion labels to match the emotion slider (Nightmare, Intense, Neutral, Peaceful, Joyful)
const emotionConfig = {
  joyful: { emoji: "😊", color: "text-green-400", bg: "bg-green-500/20", border: "border-green-500/30", label: "Joyful", filter: "Joyful" },
  peaceful: { emoji: "😌", color: "text-blue-400", bg: "bg-blue-500/20", border: "border-blue-500/30", label: "Peaceful", filter: "Peaceful" },
  neutral: { emoji: "😐", color: "text-gray-400", bg: "bg-gray-500/20", border: "border-gray-500/30", label: "Neutral", filter: "Neutral" },
  intense: { emoji: "😰", color: "text-orange-400", bg: "bg-orange-500/20", border: "border-orange-500/30", label: "Intense", filter: "Intense" },
  nightmare: { emoji: "😨", color: "text-red-400", bg: "bg-red-500/20", border: "border-red-500/30", label: "Nightmare", filter: "Nightmare" },
};

const emotionToEmoji = (emotion: string | null): string => {
  if (!emotion) return "💭";
  const lower = emotion.toLowerCase();
  if (lower.includes("joyful") || lower.includes("happy") || lower.includes("joy")) return "😊";
  if (lower.includes("intense") || lower.includes("sad") || lower.includes("melancholy")) return "😰";
  if (lower.includes("nightmare") || lower.includes("scary") || lower.includes("fear")) return "😨";
  if (lower.includes("peaceful") || lower.includes("calm")) return "😌";
  if (lower.includes("neutral")) return "😐";
  return "😴";
};

const getEmotionCategory = (emotion: string | null): string | null => {
  if (!emotion) return null;
  const lower = emotion.toLowerCase();
  if (lower.includes("nightmare") || lower.includes("scary") || lower.includes("fear")) return "nightmare";
  if (lower.includes("intense") || lower.includes("sad") || lower.includes("melancholy")) return "intense";
  if (lower.includes("neutral") || lower.includes("mixed") || lower.includes("uncertain")) return "neutral";
  if (lower.includes("peaceful") || lower.includes("calm")) return "peaceful";
  if (lower.includes("joyful") || lower.includes("happy") || lower.includes("joy") || lower.includes("excited")) return "joyful";
  return null;
};

const sleepTips = [
  { tip: "Maintain a stable sleep-wake time", icon: "🕐" },
  { tip: "Reduce blue light 2 hours before bed", icon: "📱" },
  { tip: "Avoid alcohol 3–4 hours before sleep", icon: "🍷" },
  { tip: "Try light stretching before bed", icon: "🧘" },
  { tip: "Practice parasympathetic breathing", icon: "🌬️" },
  { tip: "Keep your bedroom cool and dark", icon: "🌙" },
  { tip: "Avoid heavy meals close to bedtime", icon: "🍽️" },
  { tip: "Write down worries before sleep", icon: "📝" },
];

const emotionInsights: Record<string, string[]> = {
  intense: [
    "Elevated stress hormones may affect dream content",
    "Irregular sleep timing can influence emotional processing",
    "REM fragmentation often correlates with intense dreams",
  ],
  nightmare: [
    "Anxiety spikes can trigger vivid nightmares",
    "Sleep deprivation affects fear processing during REM",
    "Overstimulation before bed may increase nightmare frequency",
  ],
  joyful: [
    "Positive dreams often follow good sleep quality",
    "Regular sleep patterns support joyful dream content",
    "Low stress levels correlate with pleasant dreams",
  ],
};

export const HomeDashboard = ({ subscriptionTier }: HomeDashboardProps) => {
  const navigate = useNavigate();
  const [tipIndex, setTipIndex] = useState(0);
  
  const hasAccess = hasDashboardAccess(subscriptionTier);

  // Fetch dashboard data with React Query for caching
  const { data: dashboardData, isLoading: loading } = useQuery({
    queryKey: ["dashboard-dreams"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const thirtyDaysAgo = subDays(new Date(), 30).toISOString();

      // Run both queries in parallel
      const [allDreamsResult, recentDreamsResult] = await Promise.all([
        supabase
          .from("dreams")
          .select("emotion")
          .eq("user_id", user.id),
        supabase
          .from("dreams")
          .select("id, title, description, emotion, ai_image_url, created_at")
          .eq("user_id", user.id)
          .gte("created_at", thirtyDaysAgo)
          .order("created_at", { ascending: false })
      ]);

      // Process emotion counts with new labels
      const counts: Record<string, number> = { nightmare: 0, intense: 0, neutral: 0, peaceful: 0, joyful: 0 };
      if (allDreamsResult.data) {
        allDreamsResult.data.forEach((dream) => {
          const category = getEmotionCategory(dream.emotion);
          if (category && category in counts) {
            counts[category]++;
          }
        });
      }

      return {
        dreams: recentDreamsResult.data || [],
        emotionCounts: counts,
      };
    },
    staleTime: 30000, // Cache for 30 seconds
    gcTime: 60000,
  });

  const dreams = dashboardData?.dreams || [];
  const emotionCounts = dashboardData?.emotionCounts || { nightmare: 0, intense: 0, neutral: 0, peaceful: 0, joyful: 0 };

  const getDominantEmotion = (dayDreams: Dream[]): string | null => {
    if (dayDreams.length === 0) return null;
    
    for (const dream of dayDreams) {
      const emotion = dream.emotion?.toLowerCase() || "";
      if (emotion.includes("nightmare") || emotion.includes("scary") || emotion.includes("fear")) return "nightmare";
      if (emotion.includes("intense") || emotion.includes("sad") || emotion.includes("melancholy")) return "intense";
      if (emotion.includes("neutral") || emotion.includes("mixed") || emotion.includes("uncertain")) return "neutral";
      if (emotion.includes("peaceful") || emotion.includes("calm")) return "peaceful";
      if (emotion.includes("joyful") || emotion.includes("happy") || emotion.includes("joy") || emotion.includes("excited")) return "joyful";
    }
    return null;
  };

  // Calculate streaks from dreams data
  const streaks = useMemo(() => {
    const emotionDays: Record<string, number[]> = {
      nightmare: [],
      intense: [],
      neutral: [],
      peaceful: [],
      joyful: [],
    };

    const last14Days = Array.from({ length: 14 }, (_, i) => subDays(new Date(), i));
    
    last14Days.forEach((day) => {
      const dayDreams = dreams.filter((d) => isSameDay(new Date(d.created_at), day));
      const dominant = getDominantEmotion(dayDreams);
      
      Object.keys(emotionDays).forEach((emotion) => {
        emotionDays[emotion].push(dominant === emotion ? 1 : 0);
      });
    });

    const newStreaks: Record<string, EmotionStreak> = {};
    
    Object.entries(emotionDays).forEach(([emotion, days]) => {
      let streak = 0;
      for (const day of days) {
        if (day === 1) streak++;
        else break;
      }
      
      const recent = days.slice(0, 7).reduce((a, b) => a + b, 0);
      const older = days.slice(7, 14).reduce((a, b) => a + b, 0);
      
      let trend: "up" | "down" | "stable" = "stable";
      if (recent > older) trend = "up";
      else if (recent < older) trend = "down";
      
      newStreaks[emotion] = { count: streak, trend };
    });

    return newStreaks;
  }, [dreams]);

  const getLast7Days = () => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = subDays(new Date(), 6 - i);
      const dayDreams = dreams.filter((d) => isSameDay(new Date(d.created_at), date));
      const dominant = dayDreams.length > 0 ? dayDreams[0] : null;
      return {
        date,
        dream: dominant,
        emoji: dominant ? emotionToEmoji(dominant.emotion) : "💭",
      };
    });
    return days;
  };

  const getWarning = () => {
    if (streaks.nightmare?.count >= 3) {
      return {
        type: "nightmare",
        message: `You've had ${streaks.nightmare.count} nights of nightmare dreams — common when the brain processes stress. Try the sleep tips below to reset your REM cycle.`,
      };
    }
    if (streaks.intense?.count >= 3) {
      return {
        type: "intense",
        message: `You've had ${streaks.intense.count} nights of intense dreams — this can happen during periods of emotional processing. Gentle self-care can help.`,
      };
    }
    return null;
  };

  const getDominantStreakType = (): string => {
    if (streaks.nightmare?.count >= 2) return "nightmare";
    if (streaks.intense?.count >= 2) return "intense";
    if (streaks.joyful?.count >= 1) return "joyful";
    return "joyful";
  };

  const lastDream = dreams[0];
  const warning = getWarning();
  const last7Days = getLast7Days();
  const dominantType = getDominantStreakType();

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-32 bg-card/50 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Premium Dashboard Sections - Single Blur Overlay for Free Users */}
      <div className="relative">
        {!hasAccess && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/30 backdrop-blur-md rounded-xl">
            <div className="text-center p-6 max-w-sm">
              <div className="bg-primary/20 p-4 rounded-full w-fit mx-auto mb-4">
                <Lock className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-bold mb-2">Unlock Dashboard Insights</h3>
              <p className="text-muted-foreground text-sm mb-4">
                Get dream trends, analytics, mood tracking and personalized insights with Premium or Ultra
              </p>
              <Button 
                onClick={() => navigate("/subscriptions")}
                className="bg-gradient-to-r from-primary to-accent hover:opacity-90 shadow-glow"
              >
                <Crown className="h-4 w-4 mr-2" />
                Upgrade Now
              </Button>
            </div>
          </div>
        )}
        
        <div className={!hasAccess ? "pointer-events-none space-y-6" : "space-y-6"}>
          {/* Dream Trends Overview */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="p-5 bg-card/60 backdrop-blur-sm border-border/50">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" />
                Your Dream Trends
              </h3>
              <div className="grid grid-cols-5 gap-2">
                {Object.entries(emotionConfig).map(([emotion, config]) => {
                  const count = emotionCounts[emotion] || 0;
                  const streak = streaks[emotion];
                  const TrendIcon = streak?.trend === "up" ? TrendingUp : streak?.trend === "down" ? TrendingDown : Minus;
                  return (
                    <button
                      key={emotion}
                      onClick={() => navigate(`/dreams?mood=${config.filter}`)}
                      className={`p-2 rounded-xl ${config.bg} border ${config.border} text-center transition-all hover:scale-105 hover:brightness-110 active:scale-95`}
                    >
                      <span className="text-lg">{config.emoji}</span>
                      <p className={`text-lg font-bold ${config.color} mt-0.5`}>{count}</p>
                      <p className="text-[10px] text-muted-foreground leading-tight">{config.label}</p>
                      <TrendIcon className={`h-3 w-3 mx-auto mt-0.5 ${config.color}`} />
                    </button>
                  );
                })}
              </div>
            </Card>
          </motion.div>

          {/* Smart Warning */}
          {warning && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              <Card className={`p-4 ${warning.type === "scary" ? "bg-purple-500/10 border-purple-500/30" : "bg-blue-500/10 border-blue-500/30"}`}>
                <div className="flex items-start gap-3">
                  <AlertCircle className={`h-5 w-5 mt-0.5 ${warning.type === "scary" ? "text-purple-400" : "text-blue-400"}`} />
                  <p className="text-sm text-muted-foreground">{warning.message}</p>
                </div>
              </Card>
            </motion.div>
          )}

          {/* Emotion Analytics */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="p-5 bg-card/60 backdrop-blur-sm border-border/50">
              <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-accent" />
                Dream Insights
              </h3>
              <div className="space-y-2">
                {emotionInsights[dominantType]?.slice(0, 2).map((insight, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <span className="text-primary">•</span>
                    <p>{insight}</p>
                  </div>
                ))}
              </div>
            </Card>
          </motion.div>

          {/* 7-Day Emoji Map */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <Card className="p-5 bg-card/60 backdrop-blur-sm border-border/50">
              <h3 className="text-lg font-semibold mb-4">Last 7 Days</h3>
              <div className="flex justify-between">
                {last7Days.map((day, i) => (
                  <button
                    key={i}
                    onClick={() => day.dream && navigate(`/dream/${day.dream.id}`)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-all ${
                      day.dream ? "hover:bg-primary/10 cursor-pointer" : "opacity-50"
                    }`}
                  >
                    <span className="text-2xl">{day.emoji}</span>
                    <span className="text-xs text-muted-foreground">
                      {format(day.date, "EEE")}
                    </span>
                  </button>
                ))}
              </div>
            </Card>
          </motion.div>

          {/* Sleep Tips */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="p-5 bg-gradient-to-br from-primary/10 to-accent/10 border-primary/20">
              <h3 className="text-lg font-semibold mb-3">💡 Sleep Tip</h3>
              <div className="flex items-center gap-3">
                <span className="text-3xl">{sleepTips[tipIndex].icon}</span>
                <p className="text-muted-foreground">{sleepTips[tipIndex].tip}</p>
              </div>
            </Card>
          </motion.div>

          {/* Continue Dreaming */}
          {lastDream && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
            >
              <Card className="p-5 bg-card/60 backdrop-blur-sm border-border/50 overflow-hidden">
                <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-secondary" />
                  Continue Your Journey
                </h3>
                <div className="flex gap-4">
                  {lastDream.ai_image_url && (
                    <div className="w-20 h-20 rounded-xl overflow-hidden flex-shrink-0">
                      <img
                        src={lastDream.ai_image_url}
                        alt={lastDream.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium truncate">{lastDream.title}</h4>
                    <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                      {lastDream.description.slice(0, 80)}...
                    </p>
                    <Button
                      size="sm"
                      className="mt-3"
                      onClick={() => navigate(`/dream/${lastDream.id}`)}
                    >
                      <Sparkles className="h-4 w-4 mr-1" />
                      View Dream
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          )}
        </div>
      </div>
      {/* Banner ad for free users */}
      {subscriptionTier === "free" && (
        <BannerAd adSlot="home-dashboard-banner" />
      )}
    </div>
  );
};
