import { useCallback, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ExternalLink, Copy, Check } from "lucide-react";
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
  title = "Having trouble opening checkout?",
  description = "If the Stripe page is stuck loading, use the buttons below to open it again or copy the link.",
  onOpenChange,
}: Props) {
  const { toast } = useToast();

  const canCopy = useMemo(() => !!url && typeof navigator !== "undefined" && !!navigator.clipboard, [url]);

  const handleOpen = useCallback(() => {
    if (!url) return;
    navigateToExternal(url);
  }, [url]);

  const handleCopy = useCallback(async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copied", description: "Paste it into Safari/Chrome to continue." });
    } catch {
      toast({
        title: "Couldn't copy link",
        description: "Your browser blocked clipboard access. You can still select & copy the URL manually.",
        variant: "destructive",
      });
    }
  }, [toast, url]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-card">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-2">
            <Input readOnly value={url ?? ""} className="bg-background" aria-label="Checkout URL" />
            <p className="text-xs text-muted-foreground">
              Tip: long-press the URL to select it, or use Copy.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <Button onClick={handleOpen} disabled={!url} className="flex-1">
              <ExternalLink className="mr-2 h-4 w-4" />
              Open checkout
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={handleCopy}
              disabled={!canCopy}
              className="flex-1"
            >
              {canCopy ? <Copy className="mr-2 h-4 w-4" /> : <Check className="mr-2 h-4 w-4" />}
              Copy link
            </Button>
          </div>

          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="w-full">
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
