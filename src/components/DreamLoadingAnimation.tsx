import { motion } from "framer-motion";
import { Sparkles, Users } from "lucide-react";

interface DreamLoadingAnimationProps {
  hasFaces?: boolean;
}

export const DreamLoadingAnimation = ({ hasFaces = false }: DreamLoadingAnimationProps) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur-sm">
      <div className="relative flex flex-col items-center gap-6">
        {/* Cloud with Picasso painting */}
        <div className="relative w-80 h-56">
          {/* Background glow */}
          <motion.div
            className="absolute inset-0 rounded-full bg-primary/10 blur-3xl"
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.2, 0.4, 0.2],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />

          {/* Cloud */}
          <motion.svg
            viewBox="0 0 320 180"
            className="absolute inset-0 w-full h-full"
            initial={{ y: 0 }}
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            {/* Main cloud shape */}
            <motion.g>
              <ellipse cx="160" cy="120" rx="100" ry="40" fill="hsl(var(--muted))" opacity="0.9" />
              <circle cx="100" cy="100" r="45" fill="hsl(var(--muted))" opacity="0.95" />
              <circle cx="160" cy="85" r="55" fill="hsl(var(--muted))" />
              <circle cx="220" cy="100" r="40" fill="hsl(var(--muted))" opacity="0.95" />
              <circle cx="130" cy="95" r="35" fill="hsl(var(--muted))" />
              <circle cx="190" cy="90" r="40" fill="hsl(var(--muted))" />
            </motion.g>

            {/* Easel */}
            <g transform="translate(180, 45)">
              {/* Easel legs */}
              <line x1="0" y1="30" x2="-15" y2="80" stroke="hsl(var(--foreground)/0.6)" strokeWidth="3" strokeLinecap="round" />
              <line x1="40" y1="30" x2="55" y2="80" stroke="hsl(var(--foreground)/0.6)" strokeWidth="3" strokeLinecap="round" />
              <line x1="20" y1="30" x2="20" y2="85" stroke="hsl(var(--foreground)/0.6)" strokeWidth="3" strokeLinecap="round" />
              
              {/* Canvas frame */}
              <rect x="-5" y="0" width="50" height="40" rx="2" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="2" />
              
              {/* Painting in progress - animated strokes */}
              <motion.g>
                <motion.circle
                  cx="10"
                  cy="15"
                  r="8"
                  fill="hsl(var(--primary)/0.6)"
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1, 1] }}
                  transition={{ duration: 2, repeat: Infinity, repeatDelay: 1 }}
                />
                <motion.rect
                  x="22"
                  y="20"
                  width="15"
                  height="12"
                  rx="2"
                  fill="hsl(280 70% 60% / 0.6)"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: [0, 1, 1] }}
                  transition={{ duration: 2, delay: 0.5, repeat: Infinity, repeatDelay: 1 }}
                />
                <motion.path
                  d="M 5 30 Q 20 22 35 32"
                  stroke="hsl(150 60% 50% / 0.7)"
                  strokeWidth="3"
                  fill="none"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: [0, 1, 1] }}
                  transition={{ duration: 2, delay: 1, repeat: Infinity, repeatDelay: 1 }}
                />
              </motion.g>
            </g>

            {/* Picasso character */}
            <g transform="translate(115, 50)">
              {/* Body */}
              <motion.g
                animate={{ rotate: [-2, 2, -2] }}
                transition={{ duration: 0.8, repeat: Infinity, ease: "easeInOut" }}
                style={{ originX: "50%", originY: "100%" }}
              >
                {/* Smock/shirt */}
                <path
                  d="M 15 35 Q 5 45 8 70 L 42 70 Q 45 45 35 35 Z"
                  fill="hsl(var(--primary))"
                />
                {/* Paint splashes on smock */}
                <circle cx="15" cy="50" r="3" fill="hsl(280 70% 60%)" />
                <circle cx="30" cy="55" r="2" fill="hsl(150 60% 50%)" />
                <circle cx="22" cy="62" r="2.5" fill="hsl(40 90% 60%)" />
              </motion.g>

              {/* Head */}
              <circle cx="25" cy="22" r="18" fill="hsl(30 60% 75%)" />
              
              {/* Beret */}
              <ellipse cx="25" cy="8" rx="16" ry="8" fill="hsl(0 70% 40%)" />
              <circle cx="25" cy="3" r="4" fill="hsl(0 70% 40%)" />
              
              {/* Face features - quirky Picasso style */}
              <circle cx="18" cy="20" r="3" fill="hsl(var(--foreground))" /> {/* Left eye */}
              <circle cx="32" cy="18" r="4" fill="hsl(var(--foreground))" /> {/* Right eye - different size */}
              <circle cx="19" cy="19" r="1" fill="white" /> {/* Eye gleam */}
              <circle cx="33" cy="17" r="1.5" fill="white" /> {/* Eye gleam */}
              
              {/* Nose - abstract */}
              <path d="M 24 22 L 28 28 L 22 28 Z" fill="hsl(30 50% 65%)" />
              
              {/* Mustache */}
              <path
                d="M 15 32 Q 25 28 35 32"
                stroke="hsl(var(--foreground))"
                strokeWidth="3"
                fill="none"
                strokeLinecap="round"
              />

              {/* Painting arm */}
              <motion.g
                animate={{ rotate: [-15, 15, -15] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
                style={{ originX: "35px", originY: "40px" }}
              >
                {/* Arm */}
                <path
                  d="M 35 42 Q 50 35 60 25"
                  stroke="hsl(30 60% 75%)"
                  strokeWidth="8"
                  fill="none"
                  strokeLinecap="round"
                />
                {/* Hand */}
                <circle cx="60" cy="25" r="5" fill="hsl(30 60% 75%)" />
                {/* Paintbrush */}
                <motion.g>
                  <line x1="58" y1="22" x2="70" y2="10" stroke="hsl(30 40% 50%)" strokeWidth="2" strokeLinecap="round" />
                  <ellipse cx="72" cy="8" rx="4" ry="6" fill="hsl(var(--primary))" transform="rotate(-45 72 8)" />
                </motion.g>
              </motion.g>

              {/* Palette arm */}
              <path
                d="M 8 45 Q 0 50 -5 55"
                stroke="hsl(30 60% 75%)"
                strokeWidth="7"
                fill="none"
                strokeLinecap="round"
              />
              {/* Palette */}
              <ellipse cx="-10" cy="60" rx="12" ry="8" fill="hsl(30 40% 50%)" />
              <circle cx="-15" cy="58" r="3" fill="hsl(var(--primary))" />
              <circle cx="-8" cy="55" r="2.5" fill="hsl(280 70% 60%)" />
              <circle cx="-5" cy="62" r="2.5" fill="hsl(150 60% 50%)" />
              <circle cx="-12" cy="64" r="2" fill="hsl(40 90% 60%)" />
            </g>

            {/* Floating sparkles */}
            <motion.g
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <motion.circle
                cx="250"
                cy="60"
                r="3"
                fill="hsl(var(--primary))"
                animate={{ y: [0, -10, 0], scale: [1, 1.2, 1] }}
                transition={{ duration: 2, repeat: Infinity, delay: 0 }}
              />
              <motion.circle
                cx="80"
                cy="70"
                r="2"
                fill="hsl(280 70% 60%)"
                animate={{ y: [0, -8, 0], scale: [1, 1.3, 1] }}
                transition={{ duration: 2.5, repeat: Infinity, delay: 0.5 }}
              />
              <motion.circle
                cx="270"
                cy="90"
                r="2.5"
                fill="hsl(40 90% 60%)"
                animate={{ y: [0, -12, 0], scale: [1, 1.2, 1] }}
                transition={{ duration: 1.8, repeat: Infinity, delay: 1 }}
              />
            </motion.g>
          </motion.svg>
        </div>

        {/* Loading text */}
        <div className="text-center space-y-3 px-6">
          <motion.h2
            className="text-2xl font-bold text-foreground"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            Bringing Your Dreams to Life
          </motion.h2>
          
          <motion.div
            className="flex items-center justify-center gap-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <span className="text-muted-foreground">Creating magic</span>
            <motion.span
              animate={{ opacity: [1, 0, 1] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <span className="text-primary">.</span>
              <motion.span
                className="text-primary"
                animate={{ opacity: [0, 1, 0] }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 0.2,
                }}
              >
                .
              </motion.span>
              <motion.span
                className="text-primary"
                animate={{ opacity: [0, 1, 0] }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: 0.4,
                }}
              >
                .
              </motion.span>
            </motion.span>
          </motion.div>

          <motion.p
            className="text-sm text-muted-foreground max-w-xs"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
          >
            {hasFaces 
              ? "Face insertion takes a bit longer — up to 2 minutes"
              : "Our AI is painting your dream into reality"}
          </motion.p>
          
          {hasFaces && (
            <motion.div
              className="flex items-center justify-center gap-2 text-xs text-primary/70"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
            >
              <Users className="w-4 h-4" />
              <span>Merging faces into your dream</span>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};
