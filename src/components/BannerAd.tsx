import { useEffect, useState } from "react";

interface BannerAdProps {
  adSlot?: string;
  className?: string;
}

export const BannerAd = ({ adSlot = "dream-journal-banner", className = "" }: BannerAdProps) => {
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    // Simulate ad load - replace with actual ad SDK (AdMob, etc.)
    const timer = setTimeout(() => setIsLoaded(true), 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div 
      className={`w-full bg-muted/50 border border-border rounded-lg overflow-hidden ${className}`}
      data-ad-slot={adSlot}
    >
      {/* Standard mobile banner: 320x50 or 320x100 */}
      <div className="relative w-full h-[50px] sm:h-[90px] flex items-center justify-center">
        {!isLoaded ? (
          <div className="animate-pulse bg-muted w-full h-full" />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-muted/80 via-muted to-muted/80 flex items-center justify-center">
            <p className="text-[10px] text-muted-foreground/50 uppercase tracking-wider">
              Advertisement
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
