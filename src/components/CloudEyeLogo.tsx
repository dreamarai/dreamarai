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
      
      {/* Cloud shape - smooth single outline */}
      <path
        d="M78 52 
           C85 52 90 46 90 39 
           C90 32 85 26 78 26 
           C78 25 78 24 78 23 
           C78 14 70 7 60 7 
           C53 7 47 11 44 17 
           C42 16 39 15 36 15 
           C27 15 20 22 20 31 
           C20 32 20 33 20 34 
           C14 35 10 41 10 48 
           C10 56 16 62 24 62 
           L76 62 
           C78 62 80 60 80 58 
           C80 55 78 52 78 52 Z"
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
