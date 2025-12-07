import { motion } from "framer-motion";
import { useState, useEffect, useRef } from "react";
import { Play, Volume2, VolumeX } from "lucide-react";

interface VideoAdOverlayProps {
  onAdComplete: () => void;
  onAdSkipped?: () => void;
  adDurationSeconds?: number;
  isGenerationComplete?: boolean;
}

// Placeholder video URLs - replace with actual rewarded video ad network
const SAMPLE_AD_VIDEOS = [
  "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
];

export const VideoAdOverlay = ({ 
  onAdComplete, 
  adDurationSeconds = 15,
  isGenerationComplete = false,
}: VideoAdOverlayProps) => {
  const [phase, setPhase] = useState<"intro" | "playing" | "complete">("intro");
  const [timeRemaining, setTimeRemaining] = useState(adDurationSeconds);
  const [isMuted, setIsMuted] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const introTimerRef = useRef<NodeJS.Timeout | null>(null);

  const randomVideo = useRef(SAMPLE_AD_VIDEOS[Math.floor(Math.random() * SAMPLE_AD_VIDEOS.length)]);

  // Phase 1: Show intro message for 5 seconds
  useEffect(() => {
    introTimerRef.current = setTimeout(() => {
      setPhase("playing");
    }, 5000);

    return () => {
      if (introTimerRef.current) clearTimeout(introTimerRef.current);
    };
  }, []);

  // Phase 2: Countdown timer during video
  useEffect(() => {
    if (phase !== "playing") return;

    timerRef.current = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          setPhase("complete");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Auto-play video when phase changes to playing
    if (videoRef.current && videoReady) {
      videoRef.current.play().catch(console.error);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [phase, videoReady]);

  // Phase 3: When complete AND generation is done, call onAdComplete
  // Add safety timeout to prevent infinite waiting
  useEffect(() => {
    if (phase === "complete" && isGenerationComplete) {
      onAdComplete();
    }
    
    // Safety timeout - if stuck in complete phase for >60s, force complete
    if (phase === "complete") {
      const safetyTimer = setTimeout(() => {
        console.warn("VideoAdOverlay: Safety timeout triggered");
        onAdComplete();
      }, 60000);
      return () => clearTimeout(safetyTimer);
    }
  }, [phase, isGenerationComplete, onAdComplete]);

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  if (phase === "intro") {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background overflow-hidden">
        {/* Cosmic background */}
        <motion.div 
          className="absolute inset-0 opacity-60"
          style={{
            background: "radial-gradient(ellipse at 50% 50%, hsl(271 100% 68% / 0.2), transparent 70%)",
          }}
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.4, 0.7, 0.4],
          }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Floating stars */}
        {[...Array(20)].map((_, i) => (
          <motion.div
            key={`star-${i}`}
            className="absolute w-1 h-1 rounded-full bg-primary/60"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              opacity: [0.2, 1, 0.2],
              scale: [0.5, 1.2, 0.5],
            }}
            transition={{
              duration: 2 + Math.random() * 2,
              repeat: Infinity,
              delay: Math.random() * 2,
            }}
          />
        ))}

        <motion.div
          className="relative z-10 text-center px-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <motion.div
            className="mb-6"
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <Play className="w-16 h-16 text-primary mx-auto" />
          </motion.div>

          <h2 className="text-2xl font-bold text-foreground mb-3">
            We're creating your dream!
          </h2>
          
          <p className="text-muted-foreground text-lg mb-6 max-w-sm mx-auto">
            Watch a short ad while we generate your image
          </p>

          <motion.div
            className="flex items-center justify-center gap-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="w-2 h-2 rounded-full bg-primary"
                animate={{
                  scale: [1, 1.5, 1],
                  opacity: [0.4, 1, 0.4],
                }}
                transition={{
                  duration: 1.2,
                  repeat: Infinity,
                  delay: i * 0.2,
                }}
              />
            ))}
          </motion.div>

          <p className="text-xs text-muted-foreground mt-4 opacity-70">
            Your dream is being generated in the background
          </p>
        </motion.div>

        {/* Preload video during intro */}
        <video
          ref={videoRef}
          src={randomVideo.current}
          preload="auto"
          muted={isMuted}
          playsInline
          className="hidden"
          onCanPlay={() => setVideoReady(true)}
        />
      </div>
    );
  }

  if (phase === "playing") {
    return (
      <div className="fixed inset-0 z-[60] bg-black flex flex-col">
        {/* Top bar with timer */}
        <div className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-black/80 to-transparent">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-white/80 text-sm">Your dream is generating...</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={toggleMute}
                className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
              >
                {isMuted ? (
                  <VolumeX className="w-5 h-5 text-white" />
                ) : (
                  <Volume2 className="w-5 h-5 text-white" />
                )}
              </button>
              <div className="bg-white/20 px-3 py-1 rounded-full">
                <span className="text-white text-sm font-medium">{timeRemaining}s</span>
              </div>
            </div>
          </div>
          
          {/* Progress bar */}
          <div className="mt-3 h-1 bg-white/20 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-primary"
              initial={{ width: "0%" }}
              animate={{ width: `${((adDurationSeconds - timeRemaining) / adDurationSeconds) * 100}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </div>

        {/* Video container */}
        <div className="flex-1 flex items-center justify-center">
          <video
            ref={videoRef}
            src={randomVideo.current}
            autoPlay
            muted={isMuted}
            playsInline
            className="max-w-full max-h-full object-contain"
            onEnded={() => setPhase("complete")}
          />
        </div>

        {/* Bottom info bar */}
        <div className="absolute bottom-0 left-0 right-0 z-10 p-4 bg-gradient-to-t from-black/80 to-transparent">
          <div className="text-center">
            <p className="text-white/60 text-xs">
              Ad will end when your dream is ready
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Complete phase - waiting for generation
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background overflow-hidden">
      <motion.div 
        className="absolute inset-0 opacity-60"
        style={{
          background: "radial-gradient(ellipse at 50% 50%, hsl(271 100% 68% / 0.2), transparent 70%)",
        }}
      />
      
      <motion.div
        className="relative z-10 text-center px-8"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <h2 className="text-xl font-bold text-foreground mb-3">
          Almost there!
        </h2>
        <p className="text-muted-foreground mb-4">
          Just finishing up your dream...
        </p>
        <motion.div
          className="flex items-center justify-center gap-2"
        >
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-2 h-2 rounded-full bg-primary"
              animate={{
                scale: [1, 1.5, 1],
                opacity: [0.4, 1, 0.4],
              }}
              transition={{
                duration: 1.2,
                repeat: Infinity,
                delay: i * 0.2,
              }}
            />
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
};
