import { useEffect, useState } from "react";
import { isNativePlatform, showBannerAd, removeBannerAd } from "@/lib/admob";

interface BannerAdProps {
  adSlot?: string;
  className?: string;
  position?: 'TOP' | 'BOTTOM';
}

export const BannerAd = ({ adSlot = "dream-journal-banner", className = "", position = "BOTTOM" }: BannerAdProps) => {
  const [isNative, setIsNative] = useState(false);

  useEffect(() => {
    const native = isNativePlatform();
    setIsNative(native);

    if (native) {
      showBannerAd(position);
      return () => {
        removeBannerAd();
      };
    }
  }, [position]);

  // On native, AdMob renders its own native banner — we just add spacing
  if (isNative) {
    return <div className={`w-full h-[50px] sm:h-[60px] ${className}`} />;
  }

  // Web fallback placeholder
  return (
    <div 
      className={`w-full bg-muted/50 border border-border rounded-lg overflow-hidden ${className}`}
      data-ad-slot={adSlot}
    >
      <div className="relative w-full h-[50px] sm:h-[90px] flex items-center justify-center">
        <div className="w-full h-full bg-gradient-to-r from-muted/80 via-muted to-muted/80 flex items-center justify-center">
          <p className="text-[10px] text-muted-foreground/50 uppercase tracking-wider">
            Advertisement
          </p>
        </div>
      </div>
    </div>
  );
};
