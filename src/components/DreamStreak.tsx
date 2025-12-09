import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Flame, Sparkles, Gift, Calendar } from "lucide-react";
import { motion } from "framer-motion";

interface DreamStreakProps {
  streakCount: number;
  streakFaceInsertions: number;
  lastDreamDate: string | null;
  variant?: "compact" | "full";
}

export const DreamStreak = ({ 
  streakCount, 
  streakFaceInsertions, 
  lastDreamDate,
  variant = "full" 
}: DreamStreakProps) => {
  const [daysUntilFree, setDaysUntilFree] = useState(0);
  const [streakActive, setStreakActive] = useState(false);

  useEffect(() => {
    // Check if streak is still active (logged dream today or yesterday)
    if (lastDreamDate) {
      const last = new Date(lastDreamDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      last.setHours(0, 0, 0, 0);
      
      const diffDays = Math.floor((today.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
      setStreakActive(diffDays <= 1);
    }

    // Calculate days until free face insertion (3 days for free tier)
    if (streakCount < 3) {
      setDaysUntilFree(3 - streakCount);
    } else {
      setDaysUntilFree(0);
    }
  }, [streakCount, lastDreamDate]);

  const progressValue = Math.min((streakCount / 3) * 100, 100);
  const isEarning = streakCount >= 3;

  if (variant === "compact") {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-4 rounded-xl bg-gradient-to-r from-orange-500/20 via-amber-500/20 to-yellow-500/20 border border-orange-500/30"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-orange-500/30">
              <Flame className="h-4 w-4 text-orange-400" />
            </div>
            <span className="font-semibold text-sm">Dream Streak</span>
          </div>
          <Badge variant="outline" className="bg-orange-500/20 border-orange-500/40 text-orange-300">
            {streakCount} days
          </Badge>
        </div>

        {streakFaceInsertions > 0 && (
          <div className="flex items-center gap-2 mb-3 p-2 rounded-lg bg-emerald-500/20 border border-emerald-500/30">
            <Gift className="h-4 w-4 text-emerald-400" />
            <span className="text-sm text-emerald-300 font-medium">
              1 free face available today!
            </span>
          </div>
        )}

        {!isEarning ? (
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Progress to daily free faces</span>
              <span className="text-orange-300">{daysUntilFree} day{daysUntilFree > 1 ? 's' : ''} left</span>
            </div>
            <Progress value={progressValue} className="h-2 bg-muted/50" />
            <p className="text-xs text-muted-foreground">
              Log a dream daily for 3 days to unlock 1 free face insertion per day!
            </p>
          </div>
        ) : streakFaceInsertions === 0 ? (
          <div className="text-sm text-amber-400">
            <p>You've used today's free face. Log a dream tomorrow to get another!</p>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-emerald-400">
            <Sparkles className="h-4 w-4" />
            <span>1 free face per day while you maintain your streak!</span>
          </div>
        )}
      </motion.div>
    );
  }

  return (
    <Card className="p-6 bg-gradient-to-br from-orange-500/10 via-amber-500/10 to-yellow-500/10 border-orange-500/30 shadow-deep">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <motion.div 
            animate={{ scale: streakActive ? [1, 1.1, 1] : 1 }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="p-2 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 shadow-lg"
          >
            <Flame className="h-6 w-6 text-white" />
          </motion.div>
          <div>
            <h3 className="font-bold text-lg">Dream Streak</h3>
            <p className="text-sm text-muted-foreground">
              {streakActive ? "Keep logging dreams daily!" : "Start your streak today!"}
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold text-orange-400">{streakCount}</div>
          <div className="text-xs text-muted-foreground">days</div>
        </div>
      </div>

      {/* Free face available today */}
      {streakFaceInsertions > 0 && (
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mb-4 p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-emerald-400" />
              <span className="font-semibold text-emerald-300">Free Face Available Today!</span>
            </div>
            <Badge className="bg-emerald-500 text-white text-lg px-3">
              1
            </Badge>
          </div>
          <p className="text-xs text-emerald-400/80 mt-1">
            Use it on your next dream with faces!
          </p>
        </motion.div>
      )}

      {/* Progress or earning status */}
      {!isEarning ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Days until daily free faces
            </span>
            <Badge variant="outline" className="bg-orange-500/20 border-orange-500/40">
              {daysUntilFree} more day{daysUntilFree > 1 ? 's' : ''}
            </Badge>
          </div>
          <Progress value={progressValue} className="h-3 bg-muted/50" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Day {streakCount}</span>
            <span>Day 3</span>
          </div>
          <p className="text-sm text-muted-foreground bg-muted/30 p-3 rounded-lg">
            🎯 <strong>Goal:</strong> Log a dream every day for 3 consecutive days. 
            After that, you get 1 free face insertion per day while maintaining your streak!
          </p>
        </div>
      ) : streakFaceInsertions === 0 ? (
        <div className="p-4 rounded-xl bg-amber-500/20 border border-amber-500/40">
          <div className="flex items-center gap-3">
            <Calendar className="h-6 w-6 text-amber-400" />
            <div>
              <p className="font-semibold text-amber-300">Today's free face used!</p>
              <p className="text-sm text-amber-400/80">
                Log a dream tomorrow to get another free face insertion.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border border-emerald-500/40">
          <div className="flex items-center gap-3">
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              <Sparkles className="h-6 w-6 text-emerald-400" />
            </motion.div>
            <div>
              <p className="font-semibold text-emerald-300">1 free face per day!</p>
              <p className="text-sm text-emerald-400/80">
                Maintain your streak to keep getting daily free faces.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Warning about streak breaking */}
      {streakActive && streakCount > 0 && (
        <p className="mt-3 text-xs text-orange-400/70 text-center">
          ⚠️ Missing a day resets your streak to zero
        </p>
      )}
    </Card>
  );
};
