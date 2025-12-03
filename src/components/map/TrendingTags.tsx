import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, Globe, MapPin } from 'lucide-react';

interface TrendingTag {
  tag: string;
  percentage: number;
  count: number;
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
                <div 
                  className="h-1.5 rounded-full bg-primary/30 overflow-hidden"
                  style={{ width: '60px' }}
                >
                  <motion.div
                    className="h-full bg-primary rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${tag.percentage}%` }}
                    transition={{ duration: 0.6, delay: index * 0.05 }}
                  />
                </div>
                <span className="text-xs font-medium text-primary min-w-[40px] text-right">
                  {tag.percentage.toFixed(0)}%
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default TrendingTags;
