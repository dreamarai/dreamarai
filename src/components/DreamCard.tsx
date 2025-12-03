import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { useState, useRef, useEffect } from "react";
import { Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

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
  const [imageSrc, setImageSrc] = useState<string | null>(dream.ai_image_url || null);
  const [fetchedImage, setFetchedImage] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Use IntersectionObserver for lazy loading
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "50px", threshold: 0.1 }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => observer.disconnect();
  }, []);

  // Fetch image URL lazily when card becomes visible (if not already provided)
  useEffect(() => {
    if (isVisible && !imageSrc && !fetchedImage) {
      setFetchedImage(true);
      
      // Fetch just the image URL for this dream
      supabase
        .from("dreams")
        .select("ai_image_url")
        .eq("id", dream.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.ai_image_url) {
            setImageSrc(data.ai_image_url);
          }
        });
    }
  }, [isVisible, imageSrc, fetchedImage, dream.id]);

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.15 }}
      className="cursor-pointer"
      onClick={onClick}
    >
      <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
        {/* Show skeleton until image loads */}
        {!imageLoaded && (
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
        ) : !isVisible ? null : (
          <div className="w-full h-full flex items-center justify-center text-2xl">
            💭
          </div>
        )}
        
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
