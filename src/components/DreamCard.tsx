import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { useState, memo } from "react";
import { Play, Heart } from "lucide-react";

interface DreamCardProps {
  dream: {
    id: string;
    title: string;
    ai_image_url?: string;
    ai_video_url?: string;
    has_watermark?: boolean;
    likes_count?: number;
  };
  onClick?: () => void;
}

export const DreamCard = memo(({ dream, onClick }: DreamCardProps) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  
  // Check if it's a base64 image (which loads instantly)
  const isBase64 = dream.ai_image_url?.startsWith('data:');
  const imageSrc = dream.ai_image_url;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.15 }}
      className="cursor-pointer"
      onClick={onClick}
    >
      <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
        {/* Show skeleton until image loads (skip for base64) */}
        {!imageLoaded && !imageError && imageSrc && !isBase64 && (
          <Skeleton className="absolute inset-0 w-full h-full" />
        )}
        
        {imageSrc && !imageError ? (
          <img
            src={imageSrc}
            alt={dream.title}
            loading="lazy"
            decoding="async"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageError(true)}
            className={`w-full h-full object-cover transition-opacity duration-200 ${
              imageLoaded || isBase64 ? "opacity-100" : "opacity-0"
            }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-2xl">
            💭
          </div>
        )}
        
        
        {/* Watermark overlay at bottom center */}
        {dream.has_watermark && (imageLoaded || isBase64) && (
          <div className="absolute bottom-2 left-0 right-0 flex justify-center pointer-events-none">
            <span className="text-white/35 text-[8px] font-light tracking-wide drop-shadow-sm">dreamarai</span>
          </div>
        )}
        
        {/* Likes indicator */}
        {dream.likes_count !== undefined && dream.likes_count > 0 && (imageLoaded || isBase64) && (
          <div className="absolute bottom-2 left-2 bg-black/70 backdrop-blur-sm rounded-md px-2 py-1 flex items-center gap-1">
            <Heart className="h-3 w-3 text-red-500 fill-red-500" />
            <span className="text-white text-xs font-medium">{dream.likes_count}</span>
          </div>
        )}
        
        {/* Video indicator */}
        {dream.ai_video_url && (imageLoaded || isBase64) && (
          <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-sm rounded-md px-2 py-1 flex items-center gap-1">
            <Play className="h-3 w-3 text-white fill-white" />
            <span className="text-white text-xs font-medium">Video</span>
          </div>
        )}
      </div>
    </motion.div>
  );
});

DreamCard.displayName = 'DreamCard';
