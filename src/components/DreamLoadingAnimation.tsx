import { motion } from "framer-motion";
import { Users } from "lucide-react";

interface DreamLoadingAnimationProps {
  hasFaces?: boolean;
}

export const DreamLoadingAnimation = ({ hasFaces = false }: DreamLoadingAnimationProps) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-indigo-950 via-purple-950 to-slate-950">
      {/* Starry background */}
      <div className="absolute inset-0 overflow-hidden">
        {[...Array(30)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1 h-1 bg-white rounded-full"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              opacity: [0.2, 1, 0.2],
              scale: [0.8, 1.2, 0.8],
            }}
            transition={{
              duration: 2 + Math.random() * 2,
              repeat: Infinity,
              delay: Math.random() * 2,
            }}
          />
        ))}
      </div>

      <div className="relative flex flex-col items-center gap-8">
        {/* Main scene container */}
        <motion.div 
          className="relative w-[340px] h-[280px]"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          {/* Ambient glow */}
          <motion.div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full"
            style={{
              background: "radial-gradient(circle, rgba(168,85,247,0.3) 0%, transparent 70%)",
            }}
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.4, 0.7, 0.4],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />

          {/* Floating cloud platform */}
          <motion.svg
            viewBox="0 0 340 280"
            className="absolute inset-0 w-full h-full"
            initial={{ y: 0 }}
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <defs>
              {/* Cloud gradient */}
              <linearGradient id="cloudGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#e2e8f0" />
              </linearGradient>
              
              {/* Cloud shadow */}
              <linearGradient id="cloudShadow" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>

              {/* Skin tone gradient */}
              <linearGradient id="skinGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fcd5b8" />
                <stop offset="100%" stopColor="#f5c19c" />
              </linearGradient>

              {/* Beret gradient */}
              <linearGradient id="beretGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#7c3aed" />
                <stop offset="100%" stopColor="#5b21b6" />
              </linearGradient>

              {/* Smock gradient */}
              <linearGradient id="smockGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fef3c7" />
                <stop offset="100%" stopColor="#fde68a" />
              </linearGradient>

              {/* Canvas gradient */}
              <linearGradient id="canvasGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fefefe" />
                <stop offset="100%" stopColor="#f1f5f9" />
              </linearGradient>

              {/* Easel wood */}
              <linearGradient id="woodGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#92400e" />
                <stop offset="50%" stopColor="#a16207" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
            </defs>

            {/* Cloud layer - back */}
            <ellipse cx="170" cy="220" rx="120" ry="35" fill="url(#cloudShadow)" opacity="0.6" />
            
            {/* Cloud main body */}
            <g filter="drop-shadow(0 4px 6px rgba(0,0,0,0.1))">
              <ellipse cx="170" cy="200" rx="110" ry="32" fill="url(#cloudGradient)" />
              <circle cx="90" cy="185" r="40" fill="url(#cloudGradient)" />
              <circle cx="140" cy="165" r="50" fill="url(#cloudGradient)" />
              <circle cx="200" cy="160" r="55" fill="#f8fafc" />
              <circle cx="260" cy="175" r="42" fill="url(#cloudGradient)" />
              <circle cx="120" cy="175" r="35" fill="#fafafa" />
              <circle cx="230" cy="165" r="38" fill="#f8fafc" />
            </g>

            {/* Easel */}
            <g transform="translate(200, 75)">
              {/* Back leg */}
              <line x1="35" y1="30" x2="55" y2="105" stroke="url(#woodGradient)" strokeWidth="6" strokeLinecap="round" />
              {/* Front legs */}
              <line x1="0" y1="30" x2="-20" y2="105" stroke="url(#woodGradient)" strokeWidth="6" strokeLinecap="round" />
              <line x1="70" y1="30" x2="90" y2="105" stroke="url(#woodGradient)" strokeWidth="6" strokeLinecap="round" />
              {/* Cross bar */}
              <line x1="-10" y1="75" x2="80" y2="75" stroke="url(#woodGradient)" strokeWidth="4" strokeLinecap="round" />
              
              {/* Canvas */}
              <g filter="drop-shadow(2px 3px 4px rgba(0,0,0,0.2))">
                <rect x="-5" y="0" width="80" height="65" rx="2" fill="url(#canvasGradient)" stroke="#d4a574" strokeWidth="3" />
              </g>
              
              {/* Painting in progress - animated artistic strokes */}
              <g clipPath="url(#canvasClip)">
                {/* Abstract dream elements appearing */}
                <motion.circle
                  cx="25"
                  cy="22"
                  r="12"
                  fill="#a78bfa"
                  opacity="0.8"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: [0, 1, 1], opacity: [0, 0.8, 0.8] }}
                  transition={{ duration: 2.5, repeat: Infinity, repeatDelay: 0.5 }}
                />
                <motion.rect
                  x="42"
                  y="28"
                  width="25"
                  height="20"
                  rx="3"
                  fill="#f472b6"
                  opacity="0.7"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: [0, 1, 1] }}
                  transition={{ duration: 2.5, delay: 0.6, repeat: Infinity, repeatDelay: 0.5 }}
                />
                <motion.path
                  d="M 8 50 Q 35 35 62 52"
                  stroke="#34d399"
                  strokeWidth="4"
                  fill="none"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: [0, 1, 1] }}
                  transition={{ duration: 2.5, delay: 1.2, repeat: Infinity, repeatDelay: 0.5 }}
                />
                <motion.circle
                  cx="50"
                  cy="15"
                  r="8"
                  fill="#fbbf24"
                  opacity="0.9"
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1, 1] }}
                  transition={{ duration: 2.5, delay: 0.3, repeat: Infinity, repeatDelay: 0.5 }}
                />
              </g>
            </g>

            {/* Artist character */}
            <g transform="translate(95, 85)">
              {/* Body/Smock */}
              <motion.g
                animate={{ rotate: [-1, 1, -1] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                style={{ originX: "50px", originY: "100px" }}
              >
                {/* Smock */}
                <path
                  d="M 30 55 Q 15 70 20 105 L 80 105 Q 85 70 70 55 Q 50 50 30 55 Z"
                  fill="url(#smockGradient)"
                  stroke="#d97706"
                  strokeWidth="1"
                />
                {/* Smock collar */}
                <path
                  d="M 35 55 Q 50 62 65 55"
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="2"
                />
                {/* Paint splashes on smock */}
                <circle cx="35" cy="75" r="5" fill="#a78bfa" opacity="0.8" />
                <circle cx="60" cy="85" r="4" fill="#f472b6" opacity="0.7" />
                <circle cx="45" cy="92" r="3" fill="#34d399" opacity="0.8" />
                <circle cx="70" cy="72" r="3" fill="#fbbf24" opacity="0.7" />
              </motion.g>

              {/* Head */}
              <circle cx="50" cy="35" r="25" fill="url(#skinGradient)" />
              
              {/* Ears */}
              <ellipse cx="26" cy="38" rx="5" ry="7" fill="#f5c19c" />
              <ellipse cx="74" cy="38" rx="5" ry="7" fill="#f5c19c" />
              
              {/* Beret */}
              <ellipse cx="50" cy="15" rx="26" ry="12" fill="url(#beretGradient)" />
              <circle cx="50" cy="6" r="6" fill="#7c3aed" />
              {/* Beret highlight */}
              <ellipse cx="40" cy="12" rx="8" ry="4" fill="#8b5cf6" opacity="0.5" />

              {/* Hair peeking from beret */}
              <path d="M 28 22 Q 25 28 28 35" stroke="#374151" strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M 72 22 Q 75 28 72 35" stroke="#374151" strokeWidth="3" fill="none" strokeLinecap="round" />

              {/* Eyebrows */}
              <path d="M 35 26 Q 40 23 45 26" stroke="#374151" strokeWidth="2" fill="none" strokeLinecap="round" />
              <path d="M 55 25 Q 60 22 67 26" stroke="#374151" strokeWidth="2" fill="none" strokeLinecap="round" />

              {/* Eyes - expressive artist eyes */}
              <ellipse cx="40" cy="33" rx="6" ry="7" fill="white" />
              <ellipse cx="62" cy="32" rx="7" ry="8" fill="white" />
              <circle cx="41" cy="34" r="4" fill="#1e293b" />
              <circle cx="63" cy="33" r="5" fill="#1e293b" />
              <circle cx="42" cy="32" r="1.5" fill="white" />
              <circle cx="64" cy="31" r="2" fill="white" />

              {/* Nose */}
              <path d="M 50 36 L 53 44 L 47 44 Z" fill="#e8b08a" />

              {/* Mustache - artistic curly style */}
              <path
                d="M 38 48 Q 35 52 30 50 M 38 48 Q 44 52 50 48 Q 56 52 62 48 M 62 48 Q 65 52 70 50"
                stroke="#374151"
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
              />

              {/* Slight smile */}
              <path d="M 43 52 Q 50 56 57 52" stroke="#b45a3c" strokeWidth="2" fill="none" strokeLinecap="round" />

              {/* Palette arm (left) */}
              <path
                d="M 25 65 Q 10 75 5 90"
                stroke="url(#skinGradient)"
                strokeWidth="12"
                fill="none"
                strokeLinecap="round"
              />
              
              {/* Palette */}
              <g transform="translate(-15, 85)">
                <ellipse cx="15" cy="15" rx="22" ry="15" fill="#92400e" stroke="#78350f" strokeWidth="2" />
                <ellipse cx="5" cy="8" rx="3" ry="3" fill="#0" />
                {/* Paint blobs on palette */}
                <circle cx="8" cy="10" r="5" fill="#ef4444" />
                <circle cx="20" cy="6" r="4" fill="#3b82f6" />
                <circle cx="28" cy="14" r="4" fill="#22c55e" />
                <circle cx="18" cy="18" r="4" fill="#eab308" />
                <circle cx="6" cy="20" r="3" fill="#a855f7" />
              </g>

              {/* Painting arm (right) - animated */}
              <motion.g
                animate={{ rotate: [-12, 12, -12] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
                style={{ originX: "70px", originY: "60px" }}
              >
                {/* Upper arm */}
                <path
                  d="M 70 60 Q 90 50 105 40"
                  stroke="url(#skinGradient)"
                  strokeWidth="12"
                  fill="none"
                  strokeLinecap="round"
                />
                {/* Hand */}
                <circle cx="108" cy="38" r="8" fill="#fcd5b8" />
                {/* Fingers holding brush */}
                <circle cx="112" cy="33" r="3" fill="#fcd5b8" />
                
                {/* Paintbrush */}
                <g>
                  {/* Brush handle */}
                  <line x1="112" y1="32" x2="135" y2="10" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
                  {/* Ferrule (metal part) */}
                  <line x1="132" y1="13" x2="138" y2="6" stroke="#9ca3af" strokeWidth="5" strokeLinecap="round" />
                  {/* Brush tip */}
                  <motion.ellipse
                    cx="142"
                    cy="2"
                    rx="6"
                    ry="10"
                    fill="#a78bfa"
                    transform="rotate(-50 142 2)"
                    animate={{ fill: ["#a78bfa", "#f472b6", "#34d399", "#fbbf24", "#a78bfa"] }}
                    transition={{ duration: 4, repeat: Infinity }}
                  />
                </g>
              </motion.g>
            </g>

            {/* Floating magical sparkles */}
            <motion.g>
              {[
                { cx: 280, cy: 60, r: 3, delay: 0 },
                { cx: 60, cy: 80, r: 2.5, delay: 0.5 },
                { cx: 300, cy: 120, r: 2, delay: 1 },
                { cx: 40, cy: 140, r: 2.5, delay: 1.5 },
                { cx: 320, cy: 170, r: 2, delay: 0.8 },
              ].map((spark, i) => (
                <motion.circle
                  key={i}
                  cx={spark.cx}
                  cy={spark.cy}
                  r={spark.r}
                  fill="#fbbf24"
                  animate={{
                    opacity: [0, 1, 0],
                    scale: [0.5, 1.5, 0.5],
                    y: [0, -20, 0],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    delay: spark.delay,
                  }}
                />
              ))}
            </motion.g>
          </motion.svg>
        </motion.div>

        {/* Loading text */}
        <div className="text-center space-y-3 px-6">
          <motion.h2
            className="text-2xl font-bold text-white"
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
            <span className="text-purple-200">Creating magic</span>
            <motion.span className="flex">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="text-purple-400"
                  animate={{ opacity: [0, 1, 0] }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    delay: i * 0.2,
                  }}
                >
                  .
                </motion.span>
              ))}
            </motion.span>
          </motion.div>

          <motion.p
            className="text-sm text-purple-300/80 max-w-xs"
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
              className="flex items-center justify-center gap-2 text-xs text-purple-400/70"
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
