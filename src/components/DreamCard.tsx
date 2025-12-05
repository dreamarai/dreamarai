import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { Play } from "lucide-react";

interface DreamCardProps {
  dream: {
    id: string;
    title: string;
    ai_image_url?: string;
    ai_video_url?: string;
    has_watermark?: boolean;
  };
  onClick?: () => void;
}

export const DreamCard = ({ dream, onClick }: DreamCardProps) => {
  const [imageLoaded, setImageLoaded] = useState(false);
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
        {/* Show skeleton until image loads */}
        {!imageLoaded && imageSrc && (
          <Skeleton className="absolute inset-0 w-full h-full" />
        )}
        
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={dream.title}
            loading="lazy"
            decoding="async"
            onLoad={() => setImageLoaded(true)}
            className={`w-full h-full object-cover transition-opacity duration-200 ${
              imageLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-2xl">
            💭
          </div>
        )}
        
        {dream.has_watermark && imageLoaded && (
          <div className="absolute bottom-2 left-0 right-0 flex justify-center pointer-events-none">
            <span className="text-white/35 text-[8px] font-light tracking-wide drop-shadow-sm">dreamarai</span>
          </div>
        )}
        
        {/* Video indicator */}
        {dream.ai_video_url && imageLoaded && (
          <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-sm rounded-md px-2 py-1 flex items-center gap-1">
            <Play className="h-3 w-3 text-white fill-white" />
            <span className="text-white text-xs font-medium">Video</span>
          </div>
        )}
      </div>
    </motion.div>
  );
};
