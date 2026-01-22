import { useSwipeBack } from "@/hooks/useSwipeBack";

export function SwipeBackProvider() {
  // Enable swipe-back navigation globally
  useSwipeBack({ threshold: 80 });
  
  return null;
}
