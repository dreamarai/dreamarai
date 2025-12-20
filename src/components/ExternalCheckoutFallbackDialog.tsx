import { useCallback, useMemo } from "react";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ExternalLink, Copy, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { navigateToExternal } from "@/lib/navigateToExternal";

type Props = {
  open: boolean;
  url: string | null;
  title?: string;
  description?: string;
  onOpenChange: (open: boolean) => void;
};

export function ExternalCheckoutFallbackDialog({
  open,
  url,
  title = "Complete Your Purchase",
  description = "Tap below to open secure checkout",
  onOpenChange,
}: Props) {
  const { toast } = useToast();

  const canCopy = useMemo(() => !!url && typeof navigator !== "undefined" && !!navigator.clipboard, [url]);

  const handleOpen = useCallback(() => {
    if (!url) return;
    navigateToExternal(url);
    onOpenChange(false);
  }, [url, onOpenChange]);

  const handleCopy = useCallback(async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copied", description: "Paste it in your browser to continue." });
    } catch {
      toast({
        title: "Couldn't copy link",
        description: "Please try the Open Checkout button instead.",
        variant: "destructive",
      });
    }
  }, [toast, url]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md border-0 bg-gradient-to-b from-card to-background/95 backdrop-blur-xl shadow-2xl">
        <div className="flex flex-col items-center text-center py-4 space-y-6">
          {/* Premium icon */}
          <div className="relative">
            <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full" />
            <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shadow-lg">
              <Sparkles className="w-8 h-8 text-primary-foreground" />
            </div>
          </div>

          {/* Title and description */}
          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>

          {/* Primary CTA */}
          <Button 
            onClick={handleOpen} 
            disabled={!url} 
            size="lg"
            className="w-full max-w-xs h-12 text-base font-medium rounded-xl bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-lg shadow-primary/25 transition-all duration-300"
          >
            <ExternalLink className="mr-2 h-5 w-5" />
            Open Secure Checkout
          </Button>

          {/* Secondary actions */}
          <div className="flex items-center gap-3 w-full max-w-xs">
            <Button
              type="button"
              variant="outline"
              onClick={handleCopy}
              disabled={!canCopy}
              className="flex-1 h-10 rounded-xl border-border/50 hover:bg-accent/50"
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy Link
            </Button>
            <Button 
              type="button" 
              variant="ghost" 
              onClick={() => onOpenChange(false)} 
              className="flex-1 h-10 rounded-xl text-muted-foreground hover:text-foreground"
            >
              Cancel
            </Button>
          </div>

          {/* Trust badge */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground/70">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span>Secured by Stripe</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
