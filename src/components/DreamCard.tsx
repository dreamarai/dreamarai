import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { useState, memo } from "react";
import { Play, Heart, Smartphone } from "lucide-react";
import { createStoriesImage, getStoriesBase64 } from "@/lib/storiesFormat";
import { usePlatform } from "@/hooks/usePlatform";
import { useToast } from "@/hooks/use-toast";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

interface DreamCardProps {
  dream: {
    id: string;
    title: string;
    ai_image_url?: string;
    ai_image_url_original?: string;
    ai_video_url?: string;
    has_watermark?: boolean;
    likes_count?: number;
  };
  onClick?: () => void;
}

export const DreamCard = memo(({ dream, onClick }: DreamCardProps) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { isNative } = usePlatform();
  const { toast } = useToast();
  
  // Check if it's a base64 image (which loads instantly)
  const isBase64 = dream.ai_image_url?.startsWith('data:');
  const imageSrc = dream.ai_image_url;

  const handleShareToStories = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click
    
    if (sharing || !dream.ai_image_url) return;
    setSharing(true);
    
    toast({
      title: "Creating Stories format...",
      description: "Optimizing for Instagram & TikTok",
    });
    
    try {
      const sourceUrl = dream.ai_image_url_original || dream.ai_image_url;
      const storiesBase64 = await getStoriesBase64(sourceUrl, dream.title);
      const base64Data = storiesBase64.split(',')[1];
      
      if (isNative) {
        // Import Media plugin for saving to camera roll
        const { Media } = await import("@capacitor-community/media");
        
        // Save to camera roll first
        await Media.savePhoto({
          path: `data:image/png;base64,${base64Data}`,
          albumIdentifier: undefined,
        });

        toast({
          title: "Saved to Camera Roll!",
          description: "Opening Instagram Stories...",
        });

        // Try to open Instagram Stories directly via URL scheme
        const instagramUrl = `instagram-stories://share`;
        window.location.href = instagramUrl;
        
        // Fallback after delay - if still here, show manual instructions
        setTimeout(() => {
          // Use share sheet as fallback
          const fileName = `dream-story-${dream.id}.png`;
          Filesystem.writeFile({
            path: fileName,
            data: base64Data,
            directory: Directory.Cache,
          }).then((fileUri) => {
            Share.share({
              files: [fileUri.uri],
              title: "Share to Stories",
              dialogTitle: "Share to Instagram/TikTok Stories",
            });
          });
        }, 500);
      } else {
        const storiesBlob = await createStoriesImage(sourceUrl, dream.title);
        
        // Try native share, fall back to download
        let shared = false;
        if (navigator.share && navigator.canShare) {
          try {
            const file = new File([storiesBlob], "dream-story.png", { type: "image/png" });
            if (navigator.canShare({ files: [file] })) {
              await navigator.share({
                title: "My Dream",
                files: [file],
              });
              shared = true;
            }
          } catch (shareError: any) {
            // Share was cancelled or not allowed - fall through to download
            if (shareError.name !== 'AbortError') {
              console.log("Share not available, falling back to download");
            }
          }
        }
        
        if (!shared) {
          // Fallback: download the stories image
          const blobUrl = URL.createObjectURL(storiesBlob);
          const link = document.createElement("a");
          link.href = blobUrl;
          link.download = `dream-story-${dream.id}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(blobUrl);
          toast({
            title: "Stories image downloaded!",
            description: "Upload to Instagram or TikTok Stories",
          });
        }
      }
    } catch (error) {
      console.error("Stories share error:", error);
      toast({
        title: "Share failed",
        description: "Could not create stories format",
        variant: "destructive",
      });
    } finally {
      setSharing(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.15 }}
      className="cursor-pointer group"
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
        
        {/* Quick share to stories button - shows on hover/tap */}
        {(imageLoaded || isBase64) && imageSrc && (
          <button
            onClick={handleShareToStories}
            disabled={sharing}
            className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm rounded-md p-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-black/90 active:scale-95"
            title="Share to Stories"
          >
            <Smartphone className={`h-3.5 w-3.5 text-white ${sharing ? 'animate-pulse' : ''}`} />
          </button>
        )}
        
        {/* Watermark overlay at bottom center */}
        {dream.has_watermark && (imageLoaded || isBase64) && (
          <div className="absolute bottom-2 left-0 right-0 flex justify-center pointer-events-none">
            <span className="text-white/35 text-[8px] font-light tracking-wide drop-shadow-sm">dreamarAI</span>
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
