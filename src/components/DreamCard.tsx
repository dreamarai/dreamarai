import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { Calendar } from "lucide-react";
import { useState } from "react";

interface DreamCardProps {
  dream: {
    id: string;
    title: string;
    description: string;
    emotion?: string;
    tags?: string[];
    ai_image_url?: string;
    created_at: string;
    has_watermark?: boolean;
  };
  onClick?: () => void;
}

export const DreamCard = ({ dream, onClick }: DreamCardProps) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  
  const emotionEmojis: Record<string, string> = {
    scary: "😱",
    sad: "😢",
    neutral: "😐",
    calm: "😌",
    happy: "😊",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02 }}
      transition={{ duration: 0.2 }}
    >
      <Card
        className="overflow-hidden cursor-pointer bg-card/80 backdrop-blur-sm border-border hover:border-primary/50 transition-all shadow-deep hover:shadow-glow rounded-2xl"
        onClick={onClick}
      >
        {dream.ai_image_url && (
          <div className="relative aspect-video overflow-hidden rounded-t-2xl bg-muted">
            {!imageLoaded && (
              <Skeleton className="absolute inset-0 w-full h-full" />
            )}
            <img
              src={dream.ai_image_url}
              alt={dream.title}
              loading="lazy"
              onLoad={() => setImageLoaded(true)}
              className={`w-full h-full object-cover transition-opacity duration-300 ${
                imageLoaded ? "opacity-100" : "opacity-0"
              }`}
            />
            {dream.has_watermark && imageLoaded && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/20 backdrop-blur-[1px]">
                <span className="text-white/40 text-sm font-bold">DREAMARAI</span>
              </div>
            )}
          </div>
        )}
        
        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-lg line-clamp-2">{dream.title}</h3>
            {dream.emotion && (
              <span className="text-2xl flex-shrink-0">
                {emotionEmojis[dream.emotion] || "💭"}
              </span>
            )}
          </div>
          
          <p className="text-sm text-muted-foreground line-clamp-3">
            {dream.description}
          </p>
          
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="h-3 w-3" />
              {new Date(dream.created_at).toLocaleDateString()}
            </div>
            
            {dream.tags && dream.tags.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap">
                {dream.tags.slice(0, 2).map((tag, idx) => (
                  <Badge key={idx} variant="secondary" className="text-xs">
                    {tag}
                  </Badge>
                ))}
                {dream.tags.length > 2 && (
                  <Badge variant="outline" className="text-xs">
                    +{dream.tags.length - 2}
                  </Badge>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  );
};
