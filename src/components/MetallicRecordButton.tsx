import { motion } from "framer-motion";
import { Mic, Square } from "lucide-react";

interface MetallicRecordButtonProps {
  isRecording: boolean;
  isTranscribing: boolean;
  onClick: () => void;
}

export const MetallicRecordButton = ({
  isRecording,
  isTranscribing,
  onClick,
}: MetallicRecordButtonProps) => {
  return (
    <div className="relative">
      {/* Outer glow when recording */}
      {isRecording && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1.2 }}
          className="absolute inset-0 rounded-full bg-red-500/30 blur-2xl"
          style={{
            animation: "pulse 1.5s ease-in-out infinite",
          }}
        />
      )}

      {/* Main button */}
      <motion.button
        type="button"
        onClick={onClick}
        disabled={isTranscribing}
        whileTap={{ scale: 0.95 }}
        whileHover={!isTranscribing ? { scale: 1.02 } : {}}
        className={`
          relative w-36 h-36 rounded-full cursor-pointer
          transition-all duration-300 ease-out
          disabled:opacity-50 disabled:cursor-not-allowed
          focus:outline-none focus:ring-4 focus:ring-primary/30
        `}
        style={{
          background: `
            radial-gradient(ellipse at 30% 20%, hsl(0 0% 85%) 0%, transparent 50%),
            radial-gradient(ellipse at 70% 80%, hsl(0 0% 25%) 0%, transparent 50%),
            linear-gradient(145deg, 
              hsl(0 0% 75%) 0%, 
              hsl(0 0% 50%) 25%, 
              hsl(0 0% 35%) 50%, 
              hsl(0 0% 45%) 75%, 
              hsl(0 0% 60%) 100%
            )
          `,
          boxShadow: `
            inset 0 2px 4px rgba(255,255,255,0.4),
            inset 0 -2px 4px rgba(0,0,0,0.3),
            0 8px 20px rgba(0,0,0,0.4),
            0 4px 8px rgba(0,0,0,0.3)
          `,
        }}
      >
        {/* Brushed metal texture overlay */}
        <div 
          className="absolute inset-0 rounded-full opacity-30 pointer-events-none"
          style={{
            background: `repeating-linear-gradient(
              90deg,
              transparent,
              transparent 1px,
              rgba(255,255,255,0.03) 1px,
              rgba(255,255,255,0.03) 2px
            )`
          }}
        />

        {/* Inner ring/bezel */}
        <div 
          className="absolute inset-3 rounded-full"
          style={{
            background: `linear-gradient(145deg, hsl(0 0% 30%), hsl(0 0% 20%))`,
            boxShadow: `
              inset 0 2px 4px rgba(0,0,0,0.5),
              inset 0 -1px 2px rgba(255,255,255,0.1),
              0 1px 2px rgba(255,255,255,0.2)
            `,
          }}
        />

        {/* Center section with recording light */}
        <div 
          className="absolute inset-6 rounded-full flex items-center justify-center"
          style={{
            background: `radial-gradient(circle at 30% 30%, hsl(0 0% 45%), hsl(0 0% 25%))`,
            boxShadow: `inset 0 2px 6px rgba(0,0,0,0.4)`,
          }}
        >
          {/* Recording indicator light */}
          <motion.div
            animate={isRecording ? {
              boxShadow: [
                "0 0 8px 2px rgba(239, 68, 68, 0.8), 0 0 16px 4px rgba(239, 68, 68, 0.4)",
                "0 0 16px 4px rgba(239, 68, 68, 1), 0 0 32px 8px rgba(239, 68, 68, 0.6)",
                "0 0 8px 2px rgba(239, 68, 68, 0.8), 0 0 16px 4px rgba(239, 68, 68, 0.4)",
              ],
            } : {}}
            transition={{ duration: 1, repeat: Infinity }}
            className={`
              w-10 h-10 rounded-full flex items-center justify-center
              transition-all duration-300
            `}
            style={{
              background: isRecording 
                ? `radial-gradient(circle at 40% 40%, #ff6b6b, #ef4444, #dc2626)`
                : `radial-gradient(circle at 40% 40%, hsl(0 0% 35%), hsl(0 0% 20%), hsl(0 0% 15%))`,
              boxShadow: isRecording
                ? `0 0 8px 2px rgba(239, 68, 68, 0.8), 0 0 16px 4px rgba(239, 68, 68, 0.4), inset 0 1px 2px rgba(255,255,255,0.3)`
                : `inset 0 2px 4px rgba(0,0,0,0.4), 0 1px 1px rgba(255,255,255,0.1)`,
            }}
          >
            {isRecording ? (
              <Square className="w-4 h-4 text-white drop-shadow-sm" />
            ) : (
              <div className="w-2 h-2 rounded-full bg-zinc-600" />
            )}
          </motion.div>
        </div>

        {/* Highlight reflection */}
        <div 
          className="absolute top-2 left-1/4 w-1/2 h-6 rounded-full opacity-40 pointer-events-none"
          style={{
            background: `linear-gradient(180deg, rgba(255,255,255,0.6), transparent)`,
          }}
        />
      </motion.button>

      {/* Microphone icon below */}
      <motion.div 
        className="absolute -bottom-10 left-1/2 transform -translate-x-1/2"
        animate={isTranscribing ? { opacity: [0.5, 1, 0.5] } : { opacity: 1 }}
        transition={isTranscribing ? { duration: 1.5, repeat: Infinity } : {}}
      >
        <Mic className={`w-6 h-6 ${isRecording ? 'text-red-500' : 'text-muted-foreground'}`} />
      </motion.div>
    </div>
  );
};
