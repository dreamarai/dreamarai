import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Play, Pause, Volume2, VolumeX, Maximize, X, Film, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

interface CompletedEpisode {
  id: string;
  video_url: string | null;
  audio_url: string | null;
  narrative: string | null;
  arc_name: string | null;
  status: string;
  created_at: string;
  dream_ids: string[];
}

interface EpisodePlayerProps {
  episode: CompletedEpisode;
  onClose: () => void;
}

export const EpisodePlayer = ({ episode, onClose }: EpisodePlayerProps) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    // Sync video and audio playback
    const video = videoRef.current;
    const audio = audioRef.current;

    if (video && audio) {
      const syncPlay = async () => {
        if (isPlaying) {
          // Loop video until audio ends
          video.loop = true;
          await video.play().catch(console.error);
          await audio.play().catch(console.error);
        } else {
          video.pause();
          audio.pause();
        }
      };
      syncPlay();
    }
  }, [isPlaying]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
    if (videoRef.current) {
      videoRef.current.muted = true; // Video always muted, audio comes from separate track
    }
  }, [isMuted]);

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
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

  // Only stop when audio ends (not video, since video loops)
  const handleAudioEnd = () => {
    setIsPlaying(false);
    if (videoRef.current) {
      videoRef.current.loop = false;
      videoRef.current.currentTime = 0;
    }
    if (audioRef.current) audioRef.current.currentTime = 0;
  };

  const handleDownload = async () => {
    if (!episode.video_url) {
      toast({
        title: "No video available",
        description: "This episode doesn't have a video to download.",
        variant: "destructive",
      });
      return;
    }

    setIsDownloading(true);
    try {
      const response = await fetch(episode.video_url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dreamflix-episode-${format(new Date(episode.created_at), "yyyy-MM-dd")}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "Download started",
        description: "Your DreamFlix episode is downloading.",
      });
    } catch (error) {
      console.error("Download error:", error);
      toast({
        title: "Download failed",
        description: "Unable to download the video. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black flex items-center justify-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="relative w-full max-w-5xl aspect-video"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-4 right-4 z-20 bg-black/50 hover:bg-black/70 text-white"
          onClick={onClose}
        >
          <X className="h-5 w-5" />
        </Button>

        {/* Episode Label */}
        <div className="absolute top-4 left-4 z-20 bg-accent/80 backdrop-blur-sm px-3 py-1 rounded-full text-sm font-medium">
          {episode.arc_name || "Dream Episode"}
        </div>

        {/* Video Player */}
        {episode.video_url ? (
          <video
            ref={videoRef}
            src={episode.video_url}
            className="w-full h-full object-cover rounded-xl"
            muted
            playsInline
            onClick={togglePlay}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-accent/30 to-primary/30 rounded-xl flex items-center justify-center">
            <Film className="h-24 w-24 text-white/30" />
          </div>
        )}

        {/* Audio Track */}
        {episode.audio_url && (
          <audio ref={audioRef} src={episode.audio_url} onEnded={handleAudioEnd} />
        )}

        {/* Play/Pause Overlay */}
        {!isPlaying && (
          <div 
            className="absolute inset-0 flex items-center justify-center bg-black/30 cursor-pointer rounded-xl"
            onClick={togglePlay}
          >
            <motion.div
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              className="bg-white/20 backdrop-blur-md rounded-full p-6"
            >
              <Play className="h-12 w-12 text-white fill-white" />
            </motion.div>
          </div>
        )}

        {/* Narrative Overlay */}
        {episode.narrative && !isPlaying && (
          <div className="absolute bottom-20 left-4 right-4 z-10">
            <p className="text-white/90 text-center text-lg italic font-light bg-black/40 backdrop-blur-sm rounded-lg p-4">
              "{episode.narrative}"
            </p>
          </div>
        )}

        {/* Controls */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 rounded-b-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={togglePlay}
              >
                {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-white" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={toggleMute}
              >
                {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={handleDownload}
                disabled={isDownloading}
              >
                <Download className={`h-5 w-5 ${isDownloading ? "animate-pulse" : ""}`} />
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-white/60">DreamFlix Episode</span>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={toggleFullscreen}
              >
                <Maximize className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
