import { motion } from "framer-motion";
import { X, Play, Volume2, VolumeX, Maximize, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState, useRef } from "react";
import { format } from "date-fns";

interface Dream {
  id: string;
  title: string;
  description: string;
  ai_image_url: string | null;
  ai_video_url: string | null;
  tags: string[] | null;
  emotion: string | null;
  created_at: string;
}

interface WatchRecapProps {
  dream: Dream;
  onClose: () => void;
}

export const WatchRecap = ({ dream, onClose }: WatchRecapProps) => {
  const [isMuted, setIsMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const toggleFullscreen = () => {
    if (videoRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        videoRef.current.requestFullscreen();
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="relative w-full max-w-4xl mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute -top-12 right-0 text-white/60 hover:text-white hover:bg-white/10 z-10"
          onClick={onClose}
        >
          <X className="h-6 w-6" />
        </Button>

        {/* Video/Image Container */}
        <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
          {dream.ai_video_url ? (
            <>
              <video
                ref={videoRef}
                src={dream.ai_video_url}
                autoPlay
                loop
                muted={isMuted}
                className="w-full h-full object-cover"
                onClick={togglePlay}
              />
              
              {/* Video Controls */}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-white hover:bg-white/10"
                      onClick={togglePlay}
                    >
                      <Play className={`h-5 w-5 ${isPlaying ? "hidden" : ""}`} />
                      {isPlaying && <div className="w-3 h-3 bg-white rounded-sm" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-white hover:bg-white/10"
                      onClick={toggleMute}
                    >
                      {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-white hover:bg-white/10"
                      onClick={toggleFullscreen}
                    >
                      <Maximize className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              {dream.ai_image_url ? (
                <img 
                  src={dream.ai_image_url} 
                  alt={dream.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center text-white/60">
                  <p className="text-lg mb-2">No video available</p>
                  <p className="text-sm">Generate a recap video for this dream</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Dream Info */}
        <div className="mt-4 space-y-2">
          <h2 className="text-2xl font-bold">{dream.title}</h2>
          <div className="flex items-center gap-4 text-white/60 text-sm">
            <span>{format(new Date(dream.created_at), "MMMM d, yyyy")}</span>
            {dream.emotion && (
              <>
                <span>•</span>
                <span className="capitalize">{dream.emotion}</span>
              </>
            )}
          </div>
          <p className="text-white/80 line-clamp-3">{dream.description}</p>
          {dream.tags && dream.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {dream.tags.map((tag) => (
                <span 
                  key={tag} 
                  className="px-2 py-1 bg-white/10 rounded-full text-xs text-white/70"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
