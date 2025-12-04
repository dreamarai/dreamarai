import { motion } from "framer-motion";
import { Sparkles, Moon, Stars } from "lucide-react";

interface DreamLoadingAnimationProps {
  hasFaces?: boolean;
}

export const DreamLoadingAnimation = ({ hasFaces = false }: DreamLoadingAnimationProps) => {
  // Cosmic dream colors matching app palette
  const cosmicColors = ["#A55BFF", "#8B5CF6", "#6366F1", "#818CF8", "#C084FC", "#E879F9"];
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background overflow-hidden">
      {/* Animated cosmic background gradient */}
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

      {/* Floating stars in background */}
      {[...Array(30)].map((_, i) => (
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

      {/* Ethereal floating orbs */}
      {[...Array(5)].map((_, i) => (
        <motion.div
          key={`orb-${i}`}
          className="absolute rounded-full blur-2xl"
          style={{
            width: 100 + i * 40,
            height: 100 + i * 40,
            background: `radial-gradient(circle, ${cosmicColors[i % cosmicColors.length]}40, transparent)`,
            left: `${15 + i * 18}%`,
            top: `${20 + (i % 3) * 25}%`,
          }}
          animate={{
            y: [0, -30, 0],
            x: [0, 15, 0],
            opacity: [0.3, 0.6, 0.3],
          }}
          transition={{
            duration: 5 + i,
            repeat: Infinity,
            delay: i * 0.5,
            ease: "easeInOut",
          }}
        />
      ))}

      <div className="relative flex flex-col items-center gap-8 z-10 px-6">
        {/* Main dreamy scene */}
        <motion.div 
          className="relative w-[320px] h-[280px]"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8 }}
        >
          <motion.svg
            viewBox="0 0 320 280"
            className="w-full h-full"
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <defs>
              <linearGradient id="dreamGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#A55BFF" stopOpacity="0.8" />
                <stop offset="50%" stopColor="#8B5CF6" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#6366F1" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="cloudGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#C084FC" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.2" />
              </linearGradient>
              <filter id="glow">
                <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                <feMerge>
                  <feMergeNode in="coloredBlur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
              <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#E9D5FF" />
                <stop offset="60%" stopColor="#C084FC" />
                <stop offset="100%" stopColor="#A55BFF" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Dreamy clouds base */}
            <motion.g
              animate={{ opacity: [0.6, 0.9, 0.6] }}
              transition={{ duration: 3, repeat: Infinity }}
            >
              <ellipse cx="160" cy="240" rx="140" ry="35" fill="url(#cloudGradient)" />
              <circle cx="60" cy="225" r="45" fill="url(#cloudGradient)" />
              <circle cx="110" cy="205" r="55" fill="url(#cloudGradient)" />
              <circle cx="160" cy="195" r="60" fill="url(#cloudGradient)" />
              <circle cx="210" cy="200" r="55" fill="url(#cloudGradient)" />
              <circle cx="260" cy="220" r="48" fill="url(#cloudGradient)" />
            </motion.g>

            {/* Glowing moon */}
            <motion.circle
              cx="160"
              cy="100"
              r="50"
              fill="url(#moonGlow)"
              filter="url(#glow)"
              animate={{
                r: [48, 52, 48],
                opacity: [0.8, 1, 0.8],
              }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            />

            {/* Moon face - peaceful sleeping */}
            <g transform="translate(160, 100)">
              {/* Closed eyes */}
              <motion.path
                d="M -18 -8 Q -12 -4 -6 -8"
                stroke="#A55BFF"
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
                animate={{ opacity: [0.8, 1, 0.8] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
              <motion.path
                d="M 6 -8 Q 12 -4 18 -8"
                stroke="#A55BFF"
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
                animate={{ opacity: [0.8, 1, 0.8] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
              {/* Peaceful smile */}
              <path
                d="M -12 10 Q 0 20 12 10"
                stroke="#A55BFF"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
              {/* Rosy cheeks */}
              <circle cx="-22" cy="5" r="6" fill="#E879F9" opacity="0.4" />
              <circle cx="22" cy="5" r="6" fill="#E879F9" opacity="0.4" />
            </g>

            {/* Floating dream bubbles with symbols */}
            {[
              { cx: 70, cy: 80, delay: 0, symbol: "✦" },
              { cx: 250, cy: 70, delay: 0.5, symbol: "◇" },
              { cx: 90, cy: 140, delay: 1, symbol: "○" },
              { cx: 230, cy: 130, delay: 1.5, symbol: "☆" },
            ].map((bubble, i) => (
              <motion.g key={i}>
                <motion.circle
                  cx={bubble.cx}
                  cy={bubble.cy}
                  r="18"
                  fill="url(#dreamGlow)"
                  opacity="0.5"
                  animate={{
                    y: [-5, 5, -5],
                    opacity: [0.3, 0.6, 0.3],
                    scale: [0.9, 1.1, 0.9],
                  }}
                  transition={{
                    duration: 3,
                    repeat: Infinity,
                    delay: bubble.delay,
                  }}
                />
                <motion.text
                  x={bubble.cx}
                  y={bubble.cy + 5}
                  textAnchor="middle"
                  fill="#E9D5FF"
                  fontSize="14"
                  animate={{
                    y: [-5, 5, -5],
                    opacity: [0.5, 1, 0.5],
                  }}
                  transition={{
                    duration: 3,
                    repeat: Infinity,
                    delay: bubble.delay,
                  }}
                >
                  {bubble.symbol}
                </motion.text>
              </motion.g>
            ))}

            {/* Sparkle particles rising */}
            {[...Array(8)].map((_, i) => (
              <motion.circle
                key={`sparkle-${i}`}
                cx={100 + i * 18}
                cy={200}
                r={2 + (i % 2)}
                fill={cosmicColors[i % cosmicColors.length]}
                initial={{ y: 0, opacity: 0 }}
                animate={{
                  y: [-80, -150],
                  opacity: [0, 1, 0],
                  scale: [0, 1.5, 0],
                }}
                transition={{
                  duration: 2.5,
                  repeat: Infinity,
                  delay: i * 0.3,
                  ease: "easeOut",
                }}
              />
            ))}
          </motion.svg>

          {/* Orbiting stars around moon */}
          {[0, 1, 2].map((i) => (
            <motion.div
              key={`orbit-${i}`}
              className="absolute"
              style={{
                left: "50%",
                top: "35%",
                transformOrigin: "0 0",
              }}
              animate={{
                rotate: 360,
              }}
              transition={{
                duration: 6 + i * 2,
                repeat: Infinity,
                ease: "linear",
                delay: i * 0.8,
              }}
            >
              <Stars 
                className="text-primary" 
                size={12 + i * 4}
                style={{
                  transform: `translateX(${60 + i * 15}px)`,
                }}
              />
            </motion.div>
          ))}
        </motion.div>

        {/* Dreamy tagline */}
        <div className="text-center space-y-4">
          <motion.div
            className="flex items-center justify-center gap-2"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-semibold text-foreground">
              Bringing Your Dreams to Life
            </h2>
            <Sparkles className="w-5 h-5 text-primary" />
          </motion.div>

          <motion.p
            className="text-muted-foreground text-sm max-w-xs"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {hasFaces 
              ? "Weaving faces into your dreamscape... this may take up to 2 minutes"
              : "Your vision is transforming into art"}
          </motion.p>

          {/* Animated loading dots */}
          <motion.div
            className="flex items-center justify-center gap-2 pt-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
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

          {hasFaces && (
            <motion.div
              className="flex items-center justify-center gap-2 text-xs text-accent"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
            >
              <Moon className="w-4 h-4" />
              <span>Personalizing your dream</span>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};
