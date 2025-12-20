import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Timer, Sparkles } from "lucide-react";

type Props = {
  expiresAt: string | null;
  variant?: "card" | "badge" | "inline";
  className?: string;
};

export function FacePackCountdown({ expiresAt, variant = "card", className = "" }: Props) {
  const [timeRemaining, setTimeRemaining] = useState<string | null>(null);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    if (!expiresAt) {
      setTimeRemaining(null);
      setIsExpired(true);
      return;
    }

    const updateCountdown = () => {
      const now = new Date();
      const expiry = new Date(expiresAt);
      const diff = expiry.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeRemaining(null);
        setIsExpired(true);
        return;
      }

      setIsExpired(false);

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (days > 0) {
        setTimeRemaining(`${days}d ${hours}h ${minutes}m ${seconds}s`);
      } else if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
      } else if (minutes > 0) {
        setTimeRemaining(`${minutes}m ${seconds}s`);
      } else {
        setTimeRemaining(`${seconds}s`);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  if (isExpired || !timeRemaining) return null;

  if (variant === "badge") {
    return (
      <Badge className={`bg-green-500/20 text-green-400 border-green-500/30 flex items-center gap-1.5 ${className}`}>
        <Timer className="h-3 w-3" />
        <span className="font-mono text-xs">{timeRemaining}</span>
      </Badge>
    );
  }

  if (variant === "inline") {
    return (
      <div className={`flex items-center gap-2 text-green-400 ${className}`}>
        <Timer className="h-4 w-4" />
        <span className="font-mono text-sm font-medium">{timeRemaining}</span>
      </div>
    );
  }

  // Card variant (default)
  return (
    <Card className={`p-4 bg-gradient-to-r from-accent/10 to-primary/10 border-accent/30 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="absolute inset-0 bg-accent/30 blur-lg rounded-full" />
            <div className="relative p-2.5 rounded-xl bg-gradient-to-br from-accent to-accent/60">
              <Sparkles className="h-5 w-5 text-accent-foreground" />
            </div>
          </div>
          <div>
            <p className="font-semibold text-foreground">Face Pack Active</p>
            <p className="text-xs text-muted-foreground">Unlimited face insertions</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground mb-1">Time remaining</p>
          <div className="flex items-center gap-1.5 bg-background/50 px-3 py-1.5 rounded-lg border border-accent/30">
            <Timer className="h-4 w-4 text-accent" />
            <span className="font-mono text-lg font-bold text-accent">{timeRemaining}</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
