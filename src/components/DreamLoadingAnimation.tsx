import { motion } from "framer-motion";
import { Users } from "lucide-react";

interface DreamLoadingAnimationProps {
  hasFaces?: boolean;
}

export const DreamLoadingAnimation = ({ hasFaces = false }: DreamLoadingAnimationProps) => {
  // Paint splatter colors
  const splatColors = ["#FF6B6B", "#4ECDC4", "#FFE66D", "#A78BFA", "#F472B6", "#22C55E"];
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-sky-400 via-sky-300 to-sky-200">
      {/* Floating clouds in background */}
      {[...Array(6)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute"
          style={{
            left: `${10 + i * 15}%`,
            top: `${15 + (i % 3) * 25}%`,
          }}
          animate={{
            x: [0, 30, 0],
            y: [0, -10, 0],
          }}
          transition={{
            duration: 8 + i * 2,
            repeat: Infinity,
            delay: i * 0.5,
          }}
        >
          <svg width={80 + i * 10} height={50 + i * 5} viewBox="0 0 100 60">
            <ellipse cx="50" cy="40" rx="45" ry="18" fill="white" opacity="0.7" />
            <circle cx="30" cy="35" r="20" fill="white" opacity="0.8" />
            <circle cx="50" cy="25" r="25" fill="white" opacity="0.9" />
            <circle cx="70" cy="32" r="22" fill="white" opacity="0.8" />
          </svg>
        </motion.div>
      ))}

      <div className="relative flex flex-col items-center gap-6">
        {/* Main scene container */}
        <motion.div 
          className="relative w-[380px] h-[340px]"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
        >
          {/* Main cloud platform - gently floating */}
          <motion.svg
            viewBox="0 0 380 340"
            className="absolute inset-0 w-full h-full"
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            <defs>
              {/* Gradients */}
              <linearGradient id="cloudMain" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#E8F4FF" />
              </linearGradient>
              <linearGradient id="cloudShadow" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#D4E8F7" />
                <stop offset="100%" stopColor="#B8D4E8" />
              </linearGradient>
              <linearGradient id="skin" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFD5B8" />
                <stop offset="100%" stopColor="#FFCCA5" />
              </linearGradient>
              <linearGradient id="jacket" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#4A7C59" />
                <stop offset="100%" stopColor="#3D6B4A" />
              </linearGradient>
              <linearGradient id="pants" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#6B5B4F" />
                <stop offset="100%" stopColor="#5A4A3E" />
              </linearGradient>
              <linearGradient id="hat" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#5D4E3A" />
                <stop offset="100%" stopColor="#4A3F2E" />
              </linearGradient>
              <linearGradient id="easelWood" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#A67C52" />
                <stop offset="50%" stopColor="#C4956A" />
                <stop offset="100%" stopColor="#8B6B45" />
              </linearGradient>
              <linearGradient id="canvas" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FAFAFA" />
                <stop offset="100%" stopColor="#EDEDED" />
              </linearGradient>
            </defs>

            {/* Cloud shadow */}
            <ellipse cx="190" cy="295" rx="140" ry="25" fill="url(#cloudShadow)" opacity="0.5" />
            
            {/* Main fluffy cloud platform */}
            <g>
              <ellipse cx="190" cy="270" rx="130" ry="35" fill="url(#cloudMain)" />
              <circle cx="80" cy="255" r="45" fill="url(#cloudMain)" />
              <circle cx="130" cy="235" r="55" fill="#FFFFFF" />
              <circle cx="190" cy="225" r="60" fill="url(#cloudMain)" />
              <circle cx="250" cy="230" r="55" fill="#FFFFFF" />
              <circle cx="300" cy="250" r="48" fill="url(#cloudMain)" />
              <circle cx="160" cy="245" r="40" fill="#FAFAFA" />
              <circle cx="220" cy="240" r="42" fill="#FAFAFA" />
              {/* Extra fluff */}
              <circle cx="100" cy="265" r="35" fill="#FFFFFF" />
              <circle cx="280" cy="260" r="38" fill="#FFFFFF" />
            </g>

            {/* Paint box on cloud */}
            <g transform="translate(50, 195)">
              {/* Box */}
              <rect x="0" y="15" width="50" height="30" rx="3" fill="#8B4513" stroke="#6B3410" strokeWidth="2" />
              <rect x="2" y="0" width="46" height="18" rx="2" fill="#A0522D" stroke="#8B4513" strokeWidth="1" />
              {/* Paint tubes scattered */}
              <rect x="55" y="30" width="18" height="8" rx="2" fill="#EF4444" transform="rotate(-15)" />
              <rect x="30" y="48" width="16" height="7" rx="2" fill="#3B82F6" transform="rotate(25)" />
              <rect x="58" y="50" width="15" height="6" rx="2" fill="#22C55E" transform="rotate(-8)" />
              {/* Paint bottle */}
              <g transform="translate(-5, 25)">
                <rect x="0" y="8" width="12" height="18" rx="2" fill="#F5DEB3" />
                <rect x="3" y="0" width="6" height="10" rx="1" fill="#8B4513" />
              </g>
            </g>

            {/* Stool */}
            <g transform="translate(125, 175)">
              {/* Seat */}
              <ellipse cx="35" cy="20" rx="28" ry="10" fill="#8B6914" stroke="#6B5010" strokeWidth="2" />
              {/* Legs */}
              <line x1="15" y1="25" x2="5" y2="65" stroke="#6B5010" strokeWidth="6" strokeLinecap="round" />
              <line x1="55" y1="25" x2="65" y2="65" stroke="#6B5010" strokeWidth="6" strokeLinecap="round" />
              <line x1="35" y1="28" x2="35" y2="68" stroke="#6B5010" strokeWidth="5" strokeLinecap="round" />
            </g>

            {/* Easel */}
            <g transform="translate(225, 55)">
              {/* Back leg */}
              <line x1="50" y1="40" x2="75" y2="170" stroke="url(#easelWood)" strokeWidth="8" strokeLinecap="round" />
              {/* Front legs */}
              <line x1="10" y1="40" x2="-15" y2="170" stroke="url(#easelWood)" strokeWidth="8" strokeLinecap="round" />
              <line x1="90" y1="40" x2="115" y2="170" stroke="url(#easelWood)" strokeWidth="8" strokeLinecap="round" />
              {/* Shelf */}
              <rect x="-5" y="130" width="110" height="8" rx="2" fill="#A67C52" stroke="#8B6B45" strokeWidth="1" />
              {/* Top bar */}
              <rect x="5" y="25" width="90" height="8" rx="2" fill="#A67C52" />
              
              {/* Canvas with clamps */}
              <g>
                {/* Canvas shadow */}
                <rect x="7" y="37" width="86" height="92" rx="2" fill="#D4D4D4" />
                {/* Canvas */}
                <rect x="5" y="35" width="90" height="95" rx="2" fill="url(#canvas)" stroke="#C4956A" strokeWidth="3" />
                
                {/* Animated painting strokes appearing */}
                <motion.circle
                  cx="35"
                  cy="60"
                  r="15"
                  fill="#A78BFA"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: [0, 1.1, 1], opacity: [0, 1, 0.9] }}
                  transition={{ duration: 2, repeat: Infinity, repeatDelay: 1 }}
                />
                <motion.rect
                  x="55"
                  y="70"
                  width="28"
                  height="22"
                  rx="4"
                  fill="#F472B6"
                  initial={{ scaleX: 0, opacity: 0 }}
                  animate={{ scaleX: [0, 1, 1], opacity: [0, 0.85, 0.85] }}
                  transition={{ duration: 2, delay: 0.4, repeat: Infinity, repeatDelay: 1 }}
                />
                <motion.path
                  d="M 15 100 Q 50 80 85 105"
                  stroke="#4ECDC4"
                  strokeWidth="6"
                  fill="none"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: [0, 1, 1] }}
                  transition={{ duration: 2, delay: 0.8, repeat: Infinity, repeatDelay: 1 }}
                />
                <motion.circle
                  cx="70"
                  cy="50"
                  r="10"
                  fill="#FFE66D"
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.2, 1] }}
                  transition={{ duration: 2, delay: 0.2, repeat: Infinity, repeatDelay: 1 }}
                />
              </g>
            </g>

            {/* Cartoon Artist (Picasso-style) */}
            <g transform="translate(115, 60)">
              {/* Body - sitting position */}
              <motion.g
                animate={{ rotate: [-2, 2, -2] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                style={{ originX: "60px", originY: "130px" }}
              >
                {/* Jacket/coat */}
                <path
                  d="M 30 85 Q 15 100 20 145 L 25 155 L 95 155 L 100 145 Q 105 100 90 85 Q 60 75 30 85 Z"
                  fill="url(#jacket)"
                  stroke="#2D5A3D"
                  strokeWidth="2"
                />
                {/* Jacket details - lapels */}
                <path d="M 45 85 L 55 110 L 60 85" fill="#3D6B4A" stroke="#2D5A3D" strokeWidth="1" />
                <path d="M 75 85 L 65 110 L 60 85" fill="#3D6B4A" stroke="#2D5A3D" strokeWidth="1" />
                {/* Buttons */}
                <circle cx="60" cy="118" r="4" fill="#2D5A3D" />
                <circle cx="60" cy="135" r="4" fill="#2D5A3D" />
                
                {/* Paint splatters on jacket */}
                <circle cx="40" cy="120" r="5" fill="#EF4444" opacity="0.8" />
                <circle cx="82" cy="130" r="4" fill="#3B82F6" opacity="0.7" />
                <circle cx="50" cy="145" r="3" fill="#FFE66D" opacity="0.8" />
              </motion.g>

              {/* Legs on stool */}
              <path d="M 35 155 Q 30 175 45 185" fill="url(#pants)" stroke="#4A3F32" strokeWidth="2" />
              <path d="M 85 155 Q 90 175 75 185" fill="url(#pants)" stroke="#4A3F32" strokeWidth="2" />
              {/* Shoes */}
              <ellipse cx="48" cy="188" rx="15" ry="8" fill="#5D4037" stroke="#4A3328" strokeWidth="1" />
              <ellipse cx="72" cy="188" rx="15" ry="8" fill="#5D4037" stroke="#4A3328" strokeWidth="1" />

              {/* Head */}
              <ellipse cx="60" cy="50" rx="32" ry="35" fill="url(#skin)" />
              
              {/* Big cartoon nose */}
              <ellipse cx="60" cy="58" rx="12" ry="14" fill="#FFBB99" stroke="#E8A080" strokeWidth="1" />
              <circle cx="56" cy="55" r="2" fill="#FFD5B8" opacity="0.6" />
              
              {/* Ears */}
              <ellipse cx="28" cy="52" rx="8" ry="12" fill="#FFCCA5" stroke="#E8B090" strokeWidth="1" />
              <ellipse cx="92" cy="52" rx="8" ry="12" fill="#FFCCA5" stroke="#E8B090" strokeWidth="1" />

              {/* Hat (like reference) */}
              <ellipse cx="60" cy="22" rx="38" ry="12" fill="url(#hat)" />
              <path d="M 25 22 Q 25 5 60 8 Q 95 5 95 22" fill="url(#hat)" stroke="#3D3225" strokeWidth="1" />
              {/* Hat band */}
              <rect x="24" y="18" width="72" height="6" fill="#3D3225" />
              
              {/* Bird on hat (like reference!) */}
              <g transform="translate(70, -5)">
                <ellipse cx="10" cy="12" rx="8" ry="6" fill="#C4A484" />
                <circle cx="5" cy="8" r="5" fill="#D4B494" />
                <circle cx="3" cy="7" r="2" fill="#1a1a1a" />
                <circle cx="2" cy="6" r="0.8" fill="white" />
                <path d="M -2 8 L -6 7 L -2 9" fill="#FF9800" />
                <path d="M 15 10 Q 22 8 20 12 Q 18 14 15 12" fill="#A08060" />
              </g>

              {/* Eyebrows - bushy */}
              <path d="M 38 32 Q 48 27 52 32" stroke="#5D4037" strokeWidth="4" fill="none" strokeLinecap="round" />
              <path d="M 68 32 Q 72 27 82 32" stroke="#5D4037" strokeWidth="4" fill="none" strokeLinecap="round" />

              {/* Eyes - big and cartoon-like */}
              <ellipse cx="45" cy="42" rx="10" ry="12" fill="white" stroke="#333" strokeWidth="1" />
              <ellipse cx="75" cy="42" rx="10" ry="12" fill="white" stroke="#333" strokeWidth="1" />
              {/* Pupils */}
              <circle cx="48" cy="44" r="6" fill="#4A3728" />
              <circle cx="78" cy="44" r="6" fill="#4A3728" />
              {/* Eye shine */}
              <circle cx="50" cy="41" r="2.5" fill="white" />
              <circle cx="80" cy="41" r="2.5" fill="white" />

              {/* Grey beard */}
              <path 
                d="M 35 65 Q 30 80 40 90 Q 60 100 80 90 Q 90 80 85 65" 
                fill="#9CA3AF" 
                stroke="#6B7280" 
                strokeWidth="1"
              />
              {/* Beard texture */}
              <path d="M 40 70 Q 45 85 50 88" stroke="#6B7280" strokeWidth="1" fill="none" />
              <path d="M 60 68 Q 60 85 60 92" stroke="#6B7280" strokeWidth="1" fill="none" />
              <path d="M 80 70 Q 75 85 70 88" stroke="#6B7280" strokeWidth="1" fill="none" />

              {/* Smile in beard */}
              <path d="M 50 75 Q 60 82 70 75" stroke="#7A5C4A" strokeWidth="2" fill="none" strokeLinecap="round" />

              {/* Left arm holding palette */}
              <path
                d="M 25 95 Q 5 110 -10 130"
                stroke="url(#skin)"
                strokeWidth="16"
                fill="none"
                strokeLinecap="round"
              />
              {/* Hand */}
              <circle cx="-12" cy="135" r="10" fill="#FFD5B8" />
              
              {/* Palette */}
              <g transform="translate(-45, 115)">
                <ellipse cx="25" cy="25" rx="32" ry="22" fill="#8B4513" stroke="#6B3410" strokeWidth="2" />
                {/* Thumb hole */}
                <ellipse cx="12" cy="18" rx="6" ry="8" fill="#5D3A1A" />
                {/* Paint blobs */}
                <circle cx="18" cy="15" r="7" fill="#EF4444" />
                <circle cx="32" cy="10" r="6" fill="#3B82F6" />
                <circle cx="44" cy="18" r="6" fill="#22C55E" />
                <circle cx="38" cy="30" r="5" fill="#FFE66D" />
                <circle cx="24" cy="35" r="5" fill="#A855F7" />
                <circle cx="48" cy="32" r="4" fill="#F472B6" />
              </g>

              {/* Right arm painting - animated */}
              <motion.g
                animate={{ rotate: [-15, 15, -15] }}
                transition={{ duration: 0.8, repeat: Infinity, ease: "easeInOut" }}
                style={{ originX: "90px", originY: "95px" }}
              >
                {/* Arm */}
                <path
                  d="M 90 95 Q 115 80 135 55"
                  stroke="url(#skin)"
                  strokeWidth="16"
                  fill="none"
                  strokeLinecap="round"
                />
                {/* Hand */}
                <circle cx="138" cy="50" r="10" fill="#FFD5B8" />
                {/* Fingers */}
                <circle cx="145" cy="44" r="4" fill="#FFD5B8" />
                <circle cx="143" cy="38" r="3.5" fill="#FFD5B8" />
                
                {/* Paintbrush */}
                <line x1="145" y1="42" x2="175" y2="15" stroke="#C4956A" strokeWidth="5" strokeLinecap="round" />
                <line x1="172" y1="18" x2="180" y2="8" stroke="#9CA3AF" strokeWidth="6" strokeLinecap="round" />
                {/* Brush tip with color-changing animation */}
                <motion.ellipse
                  cx="184"
                  cy="3"
                  rx="8"
                  ry="12"
                  transform="rotate(-50 184 3)"
                  animate={{ fill: splatColors }}
                  transition={{ duration: 3, repeat: Infinity }}
                />
              </motion.g>
            </g>

            {/* Flying paint splatters */}
            {splatColors.map((color, i) => (
              <motion.g key={i}>
                <motion.circle
                  cx={290 + Math.sin(i * 1.2) * 30}
                  cy={70 + i * 15}
                  r={6 + i % 3 * 2}
                  fill={color}
                  initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
                  animate={{ 
                    x: [0, 40 + i * 10, 60 + i * 15],
                    y: [0, -30 - i * 5, 20 + i * 10],
                    opacity: [0, 1, 0],
                    scale: [0, 1.2, 0.5]
                  }}
                  transition={{ 
                    duration: 2,
                    repeat: Infinity,
                    delay: i * 0.3,
                    ease: "easeOut"
                  }}
                />
                {/* Splatter drops */}
                <motion.circle
                  cx={295 + Math.cos(i * 1.5) * 25}
                  cy={65 + i * 12}
                  r={3}
                  fill={color}
                  initial={{ opacity: 0 }}
                  animate={{ 
                    x: [0, 25, 45],
                    y: [0, -15, 30],
                    opacity: [0, 0.8, 0]
                  }}
                  transition={{ 
                    duration: 1.5,
                    repeat: Infinity,
                    delay: i * 0.3 + 0.2,
                  }}
                />
              </motion.g>
            ))}

            {/* Additional paint drips from brush */}
            {[0, 1, 2].map((i) => (
              <motion.circle
                key={`drip-${i}`}
                cx={360}
                cy={60}
                r={4}
                fill={splatColors[i]}
                initial={{ y: 0, opacity: 0 }}
                animate={{ 
                  y: [0, 100],
                  opacity: [0, 1, 0]
                }}
                transition={{ 
                  duration: 1.5,
                  repeat: Infinity,
                  delay: i * 0.5,
                }}
              />
            ))}
          </motion.svg>
        </motion.div>

        {/* Loading text */}
        <div className="text-center space-y-3 px-6">
          <motion.h2
            className="text-2xl font-bold text-gray-800"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            Painting Your Dreams
          </motion.h2>
          
          <motion.div
            className="flex items-center justify-center gap-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <span className="text-gray-600">Creating masterpiece</span>
            <motion.span className="flex">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="text-purple-500 font-bold"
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
            className="text-sm text-gray-500 max-w-xs"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
          >
            {hasFaces 
              ? "Adding faces takes a bit longer — up to 2 minutes"
              : "Our artist is bringing your dream to life"}
          </motion.p>
          
          {hasFaces && (
            <motion.div
              className="flex items-center justify-center gap-2 text-xs text-purple-500"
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
