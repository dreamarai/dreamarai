import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { useState, useRef, useEffect } from "react";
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
  const [isVisible, setIsVisible] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // Use IntersectionObserver for true lazy loading
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "100px", threshold: 0.1 }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => observer.disconnect();
  }, []);

  // Load image only when visible
  useEffect(() => {
    if (isVisible && dream.ai_image_url) {
      // For base64 images, load them progressively
      if (dream.ai_image_url.startsWith('data:')) {
        // Create a smaller version for initial display
        const img = new Image();
        img.onload = () => {
          setImageSrc(dream.ai_image_url!);
          setImageLoaded(true);
        };
        img.src = dream.ai_image_url;
      } else {
        // Storage URLs load quickly, set directly
        setImageSrc(dream.ai_image_url);
      }
    }
  }, [isVisible, dream.ai_image_url]);

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.2 }}
      className="cursor-pointer"
      onClick={onClick}
    >
      <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
        {/* Show skeleton until image is fully loaded */}
        {!imageLoaded && (
          <Skeleton className="absolute inset-0 w-full h-full" />
        )}
        
        {isVisible && imageSrc ? (
          <img
            src={imageSrc}
            alt={dream.title}
            onLoad={() => setImageLoaded(true)}
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              imageLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        ) : !dream.ai_image_url ? (
          <div className="w-full h-full flex items-center justify-center text-2xl">
            💭
          </div>
        ) : null}
        
        {dream.has_watermark && imageLoaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/20 backdrop-blur-[1px]">
            <span className="text-white/40 text-[8px] font-bold">DREAMARAI</span>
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
