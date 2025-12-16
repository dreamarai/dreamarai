import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, Globe, MapPin, Sparkles } from 'lucide-react';

interface TrendingTag {
  tag: string;
  percentage: number;
  count: number;
  percentageChange: number;
  isNew: boolean;
}

interface TrendingTagsProps {
  tags: TrendingTag[];
  title: string;
  icon: 'globe' | 'pin';
  isLoading?: boolean;
}

const TrendingTags: React.FC<TrendingTagsProps> = ({ tags, title, icon, isLoading }) => {
  if (isLoading) {
    return (
      <div className="bg-card/60 backdrop-blur-sm border border-border rounded-xl p-4">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-5 h-5 bg-muted animate-pulse rounded" />
          <div className="w-32 h-5 bg-muted animate-pulse rounded" />
        </div>
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center justify-between py-2">
            <div className="w-24 h-4 bg-muted animate-pulse rounded" />
            <div className="w-12 h-4 bg-muted animate-pulse rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <motion.div
      className="bg-card/60 backdrop-blur-sm border border-border rounded-xl p-4"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex items-center gap-2 mb-4">
        {icon === 'globe' ? (
          <Globe className="w-5 h-5 text-primary" />
        ) : (
          <MapPin className="w-5 h-5 text-accent" />
        )}
        <h3 className="font-semibold text-foreground">{title}</h3>
      </div>

      {tags.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">
          No trending dreams yet
        </p>
      ) : (
        <div className="space-y-1">
          {tags.map((tag, index) => (
            <motion.div
              key={tag.tag}
              className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-muted/30 transition-colors"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-muted-foreground w-4">
                  {index + 1}
                </span>
                <span className="text-sm text-foreground">{tag.tag}</span>
              </div>
              <div className="flex items-center gap-2">
                {tag.isNew ? (
                  <span className="flex items-center gap-1 text-xs font-medium text-accent">
                    <Sparkles className="w-3 h-3" />
                    NEW
                  </span>
                ) : tag.percentageChange > 0 ? (
                  <span className={`flex items-center gap-0.5 text-xs font-medium ${
                    tag.percentageChange >= 100 ? 'text-green-500' : 
                    tag.percentageChange >= 50 ? 'text-emerald-500' : 
                    'text-primary'
                  }`}>
                    <TrendingUp className="w-3 h-3" />
                    +{tag.percentageChange > 999 ? '999+' : tag.percentageChange}%
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    —
                  </span>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default TrendingTags;
