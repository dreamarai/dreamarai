import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface CloudEyeLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  animate?: boolean;
}

const sizeMap = {
  sm: "w-12 h-12",
  md: "w-16 h-16",
  lg: "w-24 h-24",
  xl: "w-32 h-32",
};

export const CloudEyeLogo = ({ className, size = "md", animate = true }: CloudEyeLogoProps) => {
  const content = (
    <svg
      viewBox="0 0 100 70"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full"
    >
      <defs>
        {/* Main gradient - pink to purple to blue */}
        <linearGradient id="cloudGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="hsl(330, 80%, 65%)" />
          <stop offset="50%" stopColor="hsl(280, 70%, 60%)" />
          <stop offset="100%" stopColor="hsl(220, 80%, 65%)" />
        </linearGradient>
        
        {/* Eye gradient */}
        <linearGradient id="eyeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="hsl(330, 80%, 70%)" />
          <stop offset="100%" stopColor="hsl(280, 70%, 55%)" />
        </linearGradient>
        
        {/* Glow filter */}
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.5" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      
      {/* 3-puff cloud - symmetrical */}
      {/* Left puff */}
      <circle
        cx="28"
        cy="38"
        r="18"
        stroke="url(#cloudGradient)"
        strokeWidth="3"
        fill="none"
        filter="url(#glow)"
      />
      {/* Center puff (larger, top) */}
      <circle
        cx="50"
        cy="28"
        r="22"
        stroke="url(#cloudGradient)"
        strokeWidth="3"
        fill="none"
        filter="url(#glow)"
      />
      {/* Right puff */}
      <circle
        cx="72"
        cy="38"
        r="18"
        stroke="url(#cloudGradient)"
        strokeWidth="3"
        fill="none"
        filter="url(#glow)"
      />
      {/* Bottom connecting arc */}
      <path
        d="M14 50 Q14 58 22 58 L78 58 Q86 58 86 50"
        stroke="url(#cloudGradient)"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        filter="url(#glow)"
      />
      
      {/* Eye - centered */}
      {/* Eye outer shape */}
      <path
        d="M50 28 C38 28 30 38 30 38 C30 38 38 48 50 48 C62 48 70 38 70 38 C70 38 62 28 50 28 Z"
        stroke="url(#eyeGradient)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      
      {/* Eye iris circle */}
      <circle
        cx="50"
        cy="38"
        r="7"
        stroke="url(#eyeGradient)"
        strokeWidth="2.5"
        fill="none"
      />
      
      {/* Eye pupil */}
      <circle
        cx="50"
        cy="38"
        r="3"
        fill="url(#eyeGradient)"
      />
      
      {/* Eye highlight */}
      <circle
        cx="52"
        cy="36"
        r="1.5"
        fill="white"
        opacity="0.8"
      />
    </svg>
  );

  if (animate) {
    return (
      <motion.div
        className={cn(sizeMap[size], "flex items-center justify-center", className)}
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ duration: 0.8, type: "spring" as const }}
      >
        {content}
      </motion.div>
    );
  }

  return (
    <div className={cn(sizeMap[size], "flex items-center justify-center", className)}>
      {content}
    </div>
  );
};

export default CloudEyeLogo;
