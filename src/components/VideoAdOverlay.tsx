import { motion } from "framer-motion";
import { useState, useEffect, useRef, useCallback } from "react";
import { Play, Volume2, VolumeX, Sparkles, Loader2, CheckCircle2 } from "lucide-react";
import { useDreamAnalytics } from "@/hooks/useDreamAnalytics";
import { isNativePlatform, showRewardedAd } from "@/lib/admob";

interface VideoAdOverlayProps {
  onAdComplete: () => void;
  onAdSkipped?: () => void;
  adDurationSeconds?: number; // Default is now 30 seconds for free users
  isGenerationComplete?: boolean;
  hasFaceInsertion?: boolean;
  tier?: string;
}

// Placeholder video URLs - replace with actual rewarded video ad network
const SAMPLE_AD_VIDEOS = [
  "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
];

const GENERATION_STEPS = [
  { label: "Analyzing your dream...", duration: 15 },
  { label: "Creating the scene...", duration: 25 },
  { label: "Adding magical details...", duration: 35 },
  { label: "Enhancing colors & lighting...", duration: 45 },
  { label: "Final touches...", duration: 55 },
];

const GENERATION_STEPS_WITH_FACE = [
  { label: "Analyzing your dream...", duration: 10 },
  { label: "Creating the scene...", duration: 20 },
  { label: "Preparing face integration...", duration: 30 },
  { label: "Inserting your face...", duration: 45 },
  { label: "Blending & refining...", duration: 55 },
  { label: "Final touches...", duration: 65 },
];

export const VideoAdOverlay = ({ 
  onAdComplete, 
  adDurationSeconds = 30, // 30 second ad for free users
  isGenerationComplete = false,
  hasFaceInsertion = false,
  tier = "free",
}: VideoAdOverlayProps) => {
  const [phase, setPhase] = useState<"intro" | "playing" | "complete" | "native">("intro");
  const [timeRemaining, setTimeRemaining] = useState(adDurationSeconds);
  const [isMuted, setIsMuted] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [adTracked, setAdTracked] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const introTimerRef = useRef<NodeJS.Timeout | null>(null);
  const elapsedTimerRef = useRef<NodeJS.Timeout | null>(null);
  const adStartTimeRef = useRef<number>(Date.now());

  const { trackAdEvent } = useDreamAnalytics();

  const randomVideo = useRef(SAMPLE_AD_VIDEOS[Math.floor(Math.random() * SAMPLE_AD_VIDEOS.length)]);
  const generationSteps = hasFaceInsertion ? GENERATION_STEPS_WITH_FACE : GENERATION_STEPS;

  // On native, use real AdMob rewarded ad instead of video player
  useEffect(() => {
    if (isNativePlatform()) {
      setPhase("native");
      trackAdEvent("started", { adDuration: adDurationSeconds, hasFaceInsertion, tier });
      showRewardedAd().then(({ rewarded }) => {
        console.log('[AdMob] Rewarded ad result:', rewarded);
        trackAdEvent(rewarded ? "completed" : "skipped", { adDuration: adDurationSeconds, tier });
        setPhase("complete");
      });
    } else {
      trackAdEvent("started", { adDuration: adDurationSeconds, hasFaceInsertion, tier });
    }
  }, []);

  // Get current generation step based on elapsed time
  const getCurrentStep = () => {
    for (let i = generationSteps.length - 1; i >= 0; i--) {
      if (elapsedTime >= generationSteps[i].duration) {
        return i;
      }
    }
    return 0;
  };

  // Track total elapsed time for generation progress
  useEffect(() => {
    elapsedTimerRef.current = setInterval(() => {
      setElapsedTime(prev => prev + 1);
    }, 1000);

    return () => {
      if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
    };
  }, []);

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
    // Track ad completion when phase becomes complete
    if (phase === "complete" && !adTracked) {
      const watchTimeSeconds = Math.round((Date.now() - adStartTimeRef.current) / 1000);
      trackAdEvent("completed", {
        adDuration: adDurationSeconds,
        watchTimeSeconds,
        hasFaceInsertion,
        tier,
      });
      setAdTracked(true);
    }

    if (phase === "complete" && isGenerationComplete) {
      onAdComplete();
    }
    
    // Safety timeout - if stuck in complete phase for >90s, force complete
    if (phase === "complete") {
      const safetyTimer = setTimeout(() => {
        console.warn("VideoAdOverlay: Safety timeout triggered");
        onAdComplete();
      }, 90000);
      return () => clearTimeout(safetyTimer);
    }
  }, [phase, isGenerationComplete, onAdComplete, adTracked, trackAdEvent, adDurationSeconds, hasFaceInsertion, tier]);

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const currentStepIndex = getCurrentStep();
  const currentStepLabel = generationSteps[Math.min(currentStepIndex, generationSteps.length - 1)].label;
  const estimatedTotalTime = hasFaceInsertion ? 70 : 45;
  const generationProgress = Math.min((elapsedTime / estimatedTotalTime) * 100, 95);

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
          
          <p className="text-muted-foreground text-lg mb-4 max-w-sm mx-auto">
            Watch a short ad while we generate your image
          </p>

          {hasFaceInsertion && (
            <div className="flex items-center justify-center gap-2 text-primary mb-4">
              <Sparkles className="w-4 h-4" />
              <span className="text-sm">Face insertion enabled - extra magic happening!</span>
            </div>
          )}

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
            {adDurationSeconds} second ad • Your dream is generating in the background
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
              <Loader2 className="w-4 h-4 text-primary animate-spin" />
              <span className="text-white/80 text-sm">{currentStepLabel}</span>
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
          
          {/* Ad Progress bar */}
          <div className="mt-3 space-y-1">
            <div className="flex justify-between text-xs text-white/60">
              <span>Ad</span>
              <span>{Math.round(((adDurationSeconds - timeRemaining) / adDurationSeconds) * 100)}%</span>
            </div>
            <div className="h-1 bg-white/20 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-primary"
                initial={{ width: "0%" }}
                animate={{ width: `${((adDurationSeconds - timeRemaining) / adDurationSeconds) * 100}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
          </div>

          {/* Generation Progress bar */}
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-xs text-white/60">
              <span>Dream Generation</span>
              <span>{Math.round(generationProgress)}%</span>
            </div>
            <div className="h-1 bg-white/20 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-accent"
                animate={{ width: `${generationProgress}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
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
          <div className="text-center space-y-1">
            {/* Step indicators */}
            <div className="flex justify-center gap-1 mb-2">
              {generationSteps.map((_, i) => (
                <div 
                  key={i}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    i <= currentStepIndex ? 'bg-primary' : 'bg-white/30'
                  }`}
                />
              ))}
            </div>
            <p className="text-white/60 text-xs">
              {hasFaceInsertion ? "Creating personalized dream with your face" : "Creating your dream visualization"}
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

      {/* Floating stars */}
      {[...Array(15)].map((_, i) => (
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
        className="relative z-10 text-center px-8 max-w-md"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        {isGenerationComplete ? (
          <>
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", damping: 10 }}
              className="mb-6"
            >
              <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
            </motion.div>
            <h2 className="text-2xl font-bold text-foreground mb-3">
              Your dream is ready! ✨
            </h2>
            <p className="text-muted-foreground mb-4">
              Opening now...
            </p>
          </>
        ) : (
          <>
            <motion.div
              className="mb-6"
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            >
              <Sparkles className="w-16 h-16 text-primary mx-auto" />
            </motion.div>
            
            <h2 className="text-xl font-bold text-foreground mb-3">
              Almost there!
            </h2>
            <p className="text-muted-foreground mb-6">
              {currentStepLabel}
            </p>

            {/* Generation progress */}
            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Dream Generation</span>
                <span>{Math.round(generationProgress)}%</span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-primary to-accent"
                  animate={{ width: `${generationProgress}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
            </div>

            {/* Step indicators */}
            <div className="flex justify-center gap-2 mb-4">
              {generationSteps.map((step, i) => (
                <div 
                  key={i}
                  className={`w-2.5 h-2.5 rounded-full transition-all ${
                    i < currentStepIndex 
                      ? 'bg-primary' 
                      : i === currentStepIndex 
                        ? 'bg-primary animate-pulse scale-125' 
                        : 'bg-muted-foreground/30'
                  }`}
                  title={step.label}
                />
              ))}
            </div>

            <p className="text-xs text-muted-foreground opacity-70">
              {hasFaceInsertion 
                ? "Face insertion takes a bit longer for best results"
                : "Just a few more seconds..."}
            </p>
          </>
        )}
      </motion.div>
    </div>
  );
};