import { useRef, useState, useEffect, ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface HorizontalScrollProps {
  children: ReactNode;
  className?: string;
  gap?: string;
}

export const HorizontalScroll = ({ children, className, gap = "gap-4" }: HorizontalScrollProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (el) {
      setCanScrollLeft(el.scrollLeft > 0);
      setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 1);
    }
  };

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener("scroll", checkScroll);
      window.addEventListener("resize", checkScroll);
      // Check again after content loads
      const timer = setTimeout(checkScroll, 100);
      return () => {
        el.removeEventListener("scroll", checkScroll);
        window.removeEventListener("resize", checkScroll);
        clearTimeout(timer);
      };
    }
  }, [children]);

  const scroll = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (el) {
      const scrollAmount = el.clientWidth * 0.8;
      el.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  return (
    <div className="relative group">
      {/* Left Arrow */}
      <button
        onClick={() => scroll("left")}
        className={cn(
          "absolute left-0 top-1/2 -translate-y-1/2 z-10",
          "w-10 h-10 rounded-full",
          "bg-white/10 backdrop-blur-md border border-white/20",
          "flex items-center justify-center",
          "transition-all duration-300",
          "hover:bg-white/20 hover:scale-110",
          "shadow-lg shadow-black/20",
          canScrollLeft 
            ? "opacity-0 group-hover:opacity-100" 
            : "opacity-0 pointer-events-none"
        )}
        aria-label="Scroll left"
      >
        <ChevronLeft className="h-5 w-5 text-white" />
      </button>

      {/* Scroll Container */}
      <div
        ref={scrollRef}
        className={cn(
          "flex overflow-x-auto scrollbar-hide",
          "scroll-smooth",
          gap,
          className
        )}
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        }}
      >
        {children}
      </div>

      {/* Right Arrow */}
      <button
        onClick={() => scroll("right")}
        className={cn(
          "absolute right-0 top-1/2 -translate-y-1/2 z-10",
          "w-10 h-10 rounded-full",
          "bg-white/10 backdrop-blur-md border border-white/20",
          "flex items-center justify-center",
          "transition-all duration-300",
          "hover:bg-white/20 hover:scale-110",
          "shadow-lg shadow-black/20",
          canScrollRight 
            ? "opacity-0 group-hover:opacity-100" 
            : "opacity-0 pointer-events-none"
        )}
        aria-label="Scroll right"
      >
        <ChevronRight className="h-5 w-5 text-white" />
      </button>

      {/* Gradient fade edges */}
      <div 
        className={cn(
          "absolute left-0 top-0 bottom-0 w-8 pointer-events-none",
          "bg-gradient-to-r from-black to-transparent",
          canScrollLeft ? "opacity-100" : "opacity-0",
          "transition-opacity duration-300"
        )} 
      />
      <div 
        className={cn(
          "absolute right-0 top-0 bottom-0 w-8 pointer-events-none",
          "bg-gradient-to-l from-black to-transparent",
          canScrollRight ? "opacity-100" : "opacity-0",
          "transition-opacity duration-300"
        )} 
      />
    </div>
  );
};
