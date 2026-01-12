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
        {/* Main gradient - magenta to purple to blue */}
        <linearGradient id="cloudGradient" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="hsl(320, 85%, 55%)" />
          <stop offset="50%" stopColor="hsl(270, 70%, 55%)" />
          <stop offset="100%" stopColor="hsl(220, 75%, 55%)" />
        </linearGradient>
      </defs>
      
      {/* Cloud shape - symmetrical */}
      <path
        d="M50 8 
           C62 8 72 16 74 28 
           C74 28 74 28 75 28 
           C84 28 92 36 92 46 
           C92 56 84 64 75 64 
           L25 64 
           C16 64 8 56 8 46 
           C8 36 16 28 25 28 
           C26 28 26 28 26 28 
           C28 16 38 8 50 8 Z"
        stroke="url(#cloudGradient)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      
      {/* Eye - centered, overlapping bottom of cloud */}
      {/* Eye outer almond shape */}
      <path
        d="M50 35 
           C36 35 26 48 26 48 
           C26 48 36 61 50 61 
           C64 61 74 48 74 48 
           C74 48 64 35 50 35 Z"
        stroke="url(#cloudGradient)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      
      {/* Eye iris circle */}
      <circle
        cx="50"
        cy="48"
        r="8"
        stroke="url(#cloudGradient)"
        strokeWidth="4"
        fill="none"
      />
      
      {/* Eye pupil */}
      <circle
        cx="50"
        cy="48"
        r="3"
        fill="url(#cloudGradient)"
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
