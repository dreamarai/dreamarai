import { useEffect, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { isNativePlatform, showInterstitialAd } from "@/lib/admob";

interface InterstitialAdProps {
  isOpen: boolean;
  onClose: () => void;
  adSlot?: string;
}

export const InterstitialAd = ({ isOpen, onClose, adSlot = "dream-result-interstitial" }: InterstitialAdProps) => {
  const [countdown, setCountdown] = useState(5);
  const [canClose, setCanClose] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCountdown(5);
      setCanClose(false);
      return;
    }

    // On native, show a real AdMob interstitial and close immediately
    if (isNativePlatform()) {
      showInterstitialAd().then(() => {
        onClose();
      });
      return;
    }

    // Web fallback: countdown timer
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setCanClose(true);
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, onClose]);

  // Don't show dialog on native — AdMob handles it
  if (isNativePlatform()) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && canClose && onClose()}>
      <DialogContent 
        className="max-w-md p-0 overflow-hidden border-border bg-background"
        data-ad-slot={adSlot}
      >
        <div className="relative">
          <div className="absolute top-3 right-3 z-10">
            {canClose ? (
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="h-8 w-8 rounded-full bg-background/80 backdrop-blur-sm hover:bg-background"
              >
                <X className="h-4 w-4" />
              </Button>
            ) : (
              <div className="h-8 w-8 rounded-full bg-background/80 backdrop-blur-sm flex items-center justify-center">
                <span className="text-sm font-medium text-muted-foreground">{countdown}</span>
              </div>
            )}
          </div>

          <div className="w-full aspect-[4/5] bg-gradient-to-br from-muted/80 via-muted to-muted/80 flex flex-col items-center justify-center p-6">
            <p className="text-[10px] text-muted-foreground/50 uppercase tracking-wider mb-4">
              Advertisement
            </p>
            <div className="text-center space-y-3">
              <div className="w-16 h-16 mx-auto rounded-xl bg-primary/10 flex items-center justify-center">
                <span className="text-2xl">✨</span>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground/70">Remove ads</p>
                <p className="text-xs text-muted-foreground">Upgrade to Premium for an ad-free experience</p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
