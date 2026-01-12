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
      viewBox="0 0 100 80"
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
          <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      
      {/* Cloud shape */}
      <path
        d="M80 55 C85 55 90 50 90 44 C90 38 85 33 79 33 C79 32 79 31 79 30 C79 20 71 12 61 12 C54 12 48 16 45 22 C43 21 41 20 38 20 C30 20 24 26 24 34 C24 35 24 36 24 37 C18 38 14 43 14 50 C14 57 19 63 26 63 L80 63 C82 63 84 61 84 59 C84 57 82 55 80 55 Z"
        stroke="url(#cloudGradient)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        filter="url(#glow)"
      />
      
      {/* Eye outer shape */}
      <path
        d="M50 32 C38 32 30 42 30 42 C30 42 38 52 50 52 C62 52 70 42 70 42 C70 42 62 32 50 32 Z"
        stroke="url(#eyeGradient)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      
      {/* Eye iris circle */}
      <circle
        cx="50"
        cy="42"
        r="7"
        stroke="url(#eyeGradient)"
        strokeWidth="2.5"
        fill="none"
      />
      
      {/* Eye pupil */}
      <circle
        cx="50"
        cy="42"
        r="3"
        fill="url(#eyeGradient)"
      />
      
      {/* Eye highlight */}
      <circle
        cx="52"
        cy="40"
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
