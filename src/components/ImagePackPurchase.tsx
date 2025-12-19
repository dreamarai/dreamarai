import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { motion } from "framer-motion";
import { Image, Zap, Package, Sparkles, Star, Crown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { usePlatform } from "@/hooks/usePlatform";
import { purchaseProduct } from "@/lib/iap";
import { IMAGE_PACKS, STRIPE_PRICES } from "@/lib/pricing";

interface ImagePackPurchaseProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userTier: "free" | "premium" | "ultra";
  onPurchaseSuccess?: () => void;
  pendingDreamData?: {
    description?: string;
    emotion?: number;
    imageStyle?: string;
    selectedFaces?: string[];
  };
}

type PurchaseMode = "single" | "bundle";
type BundleOption = "essential" | "value" | "power";

const bundleOptions: { key: BundleOption; sliderValue: number }[] = [
  { key: "essential", sliderValue: 0 },
  { key: "value", sliderValue: 1 },
  { key: "power", sliderValue: 2 },
];

export function ImagePackPurchase({ open, onOpenChange, userTier, onPurchaseSuccess, pendingDreamData }: ImagePackPurchaseProps) {
  const { toast } = useToast();
  const { isNative, isIOS } = usePlatform();
  const [purchaseMode, setPurchaseMode] = useState<PurchaseMode>("bundle");
  const [bundleSliderValue, setBundleSliderValue] = useState([0]); // Default to Essential Pack
  const [purchasing, setPurchasing] = useState(false);

  const selectedBundle = bundleOptions[bundleSliderValue[0]];
  const selectedPack = IMAGE_PACKS[selectedBundle.key];

  const handlePurchase = async () => {
    setPurchasing(true);
    
    try {
      const packToPurchase = purchaseMode === "single" ? IMAGE_PACKS.single : selectedPack;
      
      if (isNative) {
        // Native IAP
        await purchaseProduct(isIOS ? packToPurchase.iapProductId : packToPurchase.iapProductId);
        
        toast({
          title: "Purchase successful!",
          description: `${packToPurchase.images} images added to your account`,
        });
        
        onPurchaseSuccess?.();
        onOpenChange(false);
      } else {
        // Stripe checkout
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session) {
          toast({
            title: "Not authenticated",
            description: "Please log in to purchase",
            variant: "destructive",
          });
          return;
        }
        
        const { data, error } = await supabase.functions.invoke("purchase-image-pack", {
          body: { 
            priceId: packToPurchase.priceId,
            imageCount: packToPurchase.images,
          },
        });

        if (error) throw error;

        if (data?.url) {
          // Save pending dream data before redirecting to Stripe
          if (pendingDreamData) {
            sessionStorage.setItem("pendingDream", JSON.stringify(pendingDreamData));
          }
          
          const opened = window.open(data.url, "_blank", "noopener,noreferrer");
          if (!opened) {
            // Popup blocked: fall back to same-tab navigation
            window.location.href = data.url;
          } else {
            toast({
              title: "Checkout opened",
              description: "Complete your purchase in the new tab",
            });
          }
        }
      }
    } catch (error: unknown) {
      console.error("Purchase error:", error);
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      if (!errorMessage.includes('cancelled')) {
        toast({
          title: "Purchase failed",
          description: "Could not complete purchase",
          variant: "destructive",
        });
      }
    } finally {
      setPurchasing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card/95 backdrop-blur-lg border-border">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Image className="h-5 w-5 text-primary" />
            Get More Dream Images
          </DialogTitle>
          <DialogDescription>
            You've used all your monthly images. Purchase more to continue creating.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Mode Toggle */}
          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border border-border">
            <Label htmlFor="purchase-mode" className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              <span>{purchaseMode === "single" ? "Single Image" : "Bundle Pack"}</span>
            </Label>
            <Switch
              id="purchase-mode"
              checked={purchaseMode === "bundle"}
              onCheckedChange={(checked) => setPurchaseMode(checked ? "bundle" : "single")}
            />
          </div>

          {purchaseMode === "single" ? (
            /* Single Image Purchase */
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-6 bg-gradient-to-br from-primary/10 to-accent/10 rounded-xl border border-primary/30"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
                    <Sparkles className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold">Single Image</p>
                    <p className="text-sm text-muted-foreground">1 dream image</p>
                  </div>
                </div>
                <p className="text-2xl font-bold text-primary">£0.24</p>
              </div>
            </motion.div>
          ) : (
            /* Bundle Selection */
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Bundle Slider */}
              <div className="px-2 pt-2">
                <Slider
                  value={bundleSliderValue}
                  onValueChange={setBundleSliderValue}
                  max={2}
                  step={1}
                  className="w-full"
                />
                <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                  <span>10</span>
                  <span>25</span>
                  <span>60</span>
                </div>
              </div>

              {/* Selected Bundle Display */}
              <motion.div
                key={selectedBundle.key}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`p-6 rounded-xl border-2 transition-all ${
                  'popular' in selectedPack && selectedPack.popular
                    ? "bg-gradient-to-br from-secondary/20 to-primary/10 border-secondary" 
                    : 'bestValue' in selectedPack && selectedPack.bestValue
                    ? "bg-gradient-to-br from-primary/20 to-accent/10 border-primary"
                    : "bg-muted/50 border-border"
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                      'popular' in selectedPack && selectedPack.popular 
                        ? "bg-secondary/20" 
                        : 'bestValue' in selectedPack && selectedPack.bestValue 
                        ? "bg-primary/20" 
                        : "bg-muted"
                    }`}>
                      {'popular' in selectedPack && selectedPack.popular ? (
                        <Star className="h-6 w-6 text-secondary" />
                      ) : 'bestValue' in selectedPack && selectedPack.bestValue ? (
                        <Crown className="h-6 w-6 text-primary" />
                      ) : (
                        <Package className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{selectedPack.name}</p>
                        {'popular' in selectedPack && selectedPack.popular && (
                          <Badge className="bg-secondary/20 text-secondary border-secondary/50 text-xs">
                            Popular
                          </Badge>
                        )}
                        {'bestValue' in selectedPack && selectedPack.bestValue && (
                          <Badge className="bg-primary/20 text-primary border-primary/50 text-xs">
                            Best Value
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{selectedPack.images} dream images</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-primary">£{selectedPack.price.toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground">
                      £{(selectedPack.price / selectedPack.images).toFixed(3)}/image
                    </p>
                  </div>
                </div>
              </motion.div>

              {/* Quick Bundle Pills */}
              <div className="flex gap-2">
                {bundleOptions.map((option, index) => {
                  const pack = IMAGE_PACKS[option.key];
                  return (
                    <button
                      key={option.key}
                      onClick={() => setBundleSliderValue([index])}
                      className={`flex-1 p-2 rounded-lg border transition-all text-center ${
                        bundleSliderValue[0] === index
                          ? "border-primary bg-primary/10"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      <p className="font-medium text-sm">{pack.images}</p>
                      <p className="text-xs text-muted-foreground">£{pack.price.toFixed(2)}</p>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Purchase Button */}
          <Button
            onClick={handlePurchase}
            disabled={purchasing}
            className="w-full bg-primary hover:bg-primary/90 shadow-glow"
            size="lg"
          >
            {purchasing ? (
              "Processing..."
            ) : (
              <>
                <Zap className="mr-2 h-4 w-4" />
                {purchaseMode === "single" 
                  ? "Buy 1 Image • £0.24"
                  : `Buy ${selectedPack.images} Images • £${selectedPack.price.toFixed(2)}`}
              </>
            )}
          </Button>

          {/* Upgrade hint */}
          {userTier === "free" && (
            <p className="text-center text-xs text-muted-foreground">
              💡 Upgrade to Premium for 100 images/month or Ultra for unlimited
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
