import { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { usePlatform } from "./usePlatform";

interface SwipeBackOptions {
  threshold?: number; // Minimum swipe distance to trigger navigation
  enabled?: boolean;
}

export function useSwipeBack(options: SwipeBackOptions = {}) {
  const { threshold = 80, enabled = true } = options;
  const navigate = useNavigate();
  const location = useLocation();
  const { isNative } = usePlatform();
  
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const touchCurrentX = useRef<number | null>(null);

  useEffect(() => {
    // Only enable on native apps and non-home pages
    if (!enabled || !isNative) return;
    
    // Don't enable swipe back on the home page
    const isHomePage = location.pathname === "/" || location.pathname === "/auth";
    if (isHomePage) return;

    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      // Only trigger if touch starts from the left edge (within 30px)
      if (touch.clientX <= 30) {
        touchStartX.current = touch.clientX;
        touchStartY.current = touch.clientY;
        touchCurrentX.current = touch.clientX;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (touchStartX.current === null) return;
      
      const touch = e.touches[0];
      touchCurrentX.current = touch.clientX;
      
      // Check if horizontal swipe is more significant than vertical
      const deltaX = touch.clientX - touchStartX.current;
      const deltaY = Math.abs(touch.clientY - (touchStartY.current || 0));
      
      // If vertical movement is greater, cancel the gesture
      if (deltaY > Math.abs(deltaX)) {
        touchStartX.current = null;
        touchStartY.current = null;
        return;
      }
      
      // Prevent scrolling during horizontal swipe
      if (deltaX > 20) {
        e.preventDefault();
      }
    };

    const handleTouchEnd = () => {
      if (touchStartX.current === null || touchCurrentX.current === null) {
        touchStartX.current = null;
        touchStartY.current = null;
        touchCurrentX.current = null;
        return;
      }
      
      const deltaX = touchCurrentX.current - touchStartX.current;
      
      // If swipe distance exceeds threshold, navigate back
      if (deltaX >= threshold) {
        navigate(-1);
      }
      
      touchStartX.current = null;
      touchStartY.current = null;
      touchCurrentX.current = null;
    };

    document.addEventListener("touchstart", handleTouchStart, { passive: true });
    document.addEventListener("touchmove", handleTouchMove, { passive: false });
    document.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      document.removeEventListener("touchstart", handleTouchStart);
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("touchend", handleTouchEnd);
    };
  }, [enabled, isNative, location.pathname, navigate, threshold]);
}
