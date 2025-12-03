import React from 'react';
import { motion } from 'framer-motion';
import { Globe, MapPin, Smile, Frown, Meh, Cloud, Zap } from 'lucide-react';

interface MoodTrend {
  mood: string;
  percentage: number;
  count: number;
}

interface MoodTrendsProps {
  moods: MoodTrend[];
  title: string;
  icon: 'globe' | 'pin';
  isLoading?: boolean;
}

const moodConfig: Record<string, { label: string; icon: React.ReactNode; color: string; bgColor: string }> = {
  happy: { 
    label: 'Happy', 
    icon: <Smile className="w-4 h-4" />, 
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-400/20'
  },
  calm: { 
    label: 'Calm', 
    icon: <Cloud className="w-4 h-4" />, 
    color: 'text-blue-400',
    bgColor: 'bg-blue-400/20'
  },
  neutral: { 
    label: 'Neutral', 
    icon: <Meh className="w-4 h-4" />, 
    color: 'text-gray-400',
    bgColor: 'bg-gray-400/20'
  },
  sad: { 
    label: 'Sad', 
    icon: <Frown className="w-4 h-4" />, 
    color: 'text-indigo-400',
    bgColor: 'bg-indigo-400/20'
  },
  scary: { 
    label: 'Scary', 
    icon: <Zap className="w-4 h-4" />, 
    color: 'text-red-400',
    bgColor: 'bg-red-400/20'
  },
};

const MoodTrends: React.FC<MoodTrendsProps> = ({ moods, title, icon, isLoading }) => {
  if (isLoading) {
    return (
      <div className="bg-card/60 backdrop-blur-sm border border-border rounded-xl p-4">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-5 h-5 bg-muted rounded animate-pulse" />
          <div className="h-5 bg-muted rounded w-32 animate-pulse" />
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-8 h-8 bg-muted rounded-lg animate-pulse" />
              <div className="flex-1">
                <div className="h-4 bg-muted rounded w-20 mb-1 animate-pulse" />
                <div className="h-2 bg-muted rounded w-full animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const IconComponent = icon === 'globe' ? Globe : MapPin;
  const top3Moods = moods.slice(0, 3);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card/60 backdrop-blur-sm border border-border rounded-xl p-4"
    >
      <div className="flex items-center gap-2 mb-4">
        <IconComponent className="w-5 h-5 text-accent" />
        <h3 className="font-semibold text-sm">{title}</h3>
      </div>

      {top3Moods.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">
          No mood data available yet
        </p>
      ) : (
        <div className="space-y-3">
          {top3Moods.map((item, index) => {
            const config = moodConfig[item.mood] || {
              label: item.mood,
              icon: <Meh className="w-4 h-4" />,
              color: 'text-gray-400',
              bgColor: 'bg-gray-400/20'
            };

            return (
              <motion.div
                key={item.mood}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex items-center gap-3"
              >
                <div className={`flex items-center justify-center w-8 h-8 rounded-lg ${config.bgColor}`}>
                  <span className={config.color}>{config.icon}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium capitalize">{config.label}</span>
                    <span className="text-xs text-muted-foreground">{Math.round(item.percentage)}%</span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${item.percentage}%` }}
                      transition={{ duration: 0.5, delay: index * 0.1 }}
                      className={`h-full rounded-full ${config.bgColor.replace('/20', '')}`}
                      style={{ 
                        backgroundColor: config.color.includes('yellow') ? 'rgb(250 204 21)' :
                                        config.color.includes('blue') ? 'rgb(96 165 250)' :
                                        config.color.includes('gray') ? 'rgb(156 163 175)' :
                                        config.color.includes('indigo') ? 'rgb(129 140 248)' :
                                        'rgb(248 113 113)'
                      }}
                    />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
};

export default MoodTrends;
