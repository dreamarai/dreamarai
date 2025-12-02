import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Crown, Sparkles, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { usePlatform } from "@/hooks/usePlatform";
import { purchaseProduct, IAP_PRODUCTS } from "@/lib/iap";
import { SUBSCRIPTION_TIERS, BOLT_ONS } from "@/lib/pricing";

const Subscriptions = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isNative, isIOS } = usePlatform();
  const [currentTier, setCurrentTier] = useState<string>("free");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("subscription_tier")
        .eq("id", user.id)
        .single();

      if (data) {
        setCurrentTier(data.subscription_tier || "free");
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const plans = [
    {
      tier: "free",
      name: "Free",
      price: "£0",
      period: "forever",
      priceId: null,
      icon: Sparkles,
      color: "text-muted-foreground",
      features: [
        "3 dreams per week",
        "Watermarked images",
        "AI-generated images",
        "Basic dream journal",
      ],
      boltOns: [
        "Extra dreams: £0.24 (watermarked)",
        "Remove watermark: +£0.49",
        "Add face: +£0.99 per image",
        "Videos: £2.99 each",
      ],
    },
    {
      tier: "premium",
      name: "Premium",
      price: "£4.99",
      period: "month",
      priceId: SUBSCRIPTION_TIERS.premium.priceId,
      icon: Zap,
      color: "text-secondary",
      features: [
        "30 dreams per month",
        "No watermarks",
        "Free face insertion included",
        "Faster generation",
        "Full trending map access",
      ],
      boltOns: [
        "Extra dreams: £0.24 (no watermark)",
        "Add face to extras: +£0.99",
        "Videos: £2.99 each",
      ],
      note: "Face insertion included in your 30 monthly dreams",
    },
    {
      tier: "ultra",
      name: "Ultra",
      price: "£8.99",
      period: "month",
      priceId: SUBSCRIPTION_TIERS.ultra.priceId,
      icon: Crown,
      color: "text-primary",
      features: [
        "Unlimited dreams",
        "3 free videos/month",
        "No watermarks",
        "Free face insertion",
        "Speed priority",
      ],
      boltOns: [
        "Additional videos: £1.99 each",
      ],
      highlight: true,
    },
  ];

  const handleUpgrade = async (tier: string, priceId: string | null) => {
    if (tier === currentTier) {
      toast({
        title: "Already subscribed",
        description: `You're already on the ${tier} plan`,
      });
      return;
    }

    if (!priceId) {
      toast({
        title: "Invalid plan",
        description: "Cannot upgrade to this plan",
        variant: "destructive",
      });
      return;
    }

    try {
      if (isNative) {
        await handleNativeIAP(tier);
      } else {
        await handleStripeCheckout(priceId);
      }
    } catch (error) {
      console.error("Error during upgrade:", error);
      toast({
        title: "Error",
        description: "Failed to start checkout process",
        variant: "destructive",
      });
    }
  };

  const handleNativeIAP = async (tier: string) => {
    try {
      let productId: string;
      
      if (tier === "premium") {
        productId = isIOS ? IAP_PRODUCTS.premium.ios : IAP_PRODUCTS.premium.android;
      } else if (tier === "ultra") {
        productId = isIOS ? IAP_PRODUCTS.ultra.ios : IAP_PRODUCTS.ultra.android;
      } else {
        throw new Error("Invalid tier for IAP");
      }

      toast({
        title: "Opening purchase flow",
        description: `Connecting to ${isIOS ? 'App Store' : 'Google Play'}...`,
      });

      await purchaseProduct(productId);

      toast({
        title: "Purchase successful!",
        description: "Your subscription has been activated.",
      });

      await fetchProfile();
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      if (errorMessage.includes('cancelled')) {
        toast({
          title: "Purchase cancelled",
          description: "You cancelled the purchase.",
        });
      } else {
        throw error;
      }
    }
  };

  const handleStripeCheckout = async (priceId: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      toast({
        title: "Not authenticated",
        description: "Please log in to upgrade your subscription",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }

    const { data, error } = await supabase.functions.invoke("create-checkout", {
      body: { priceId },
    });

    if (error) throw error;

    if (data?.url) {
      window.open(data.url, "_blank");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-nebula flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-nebula p-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Button variant="ghost" onClick={() => navigate("/settings")} className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold mb-2">Choose Your Plan</h1>
            <p className="text-muted-foreground">
              Unlock the full power of your dreams
            </p>
            {isNative && (
              <Badge variant="secondary" className="mt-2">
                {isIOS ? 'App Store' : 'Google Play'} Billing
              </Badge>
            )}
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {plans.map((plan, idx) => {
              const Icon = plan.icon;
              const isCurrent = currentTier === plan.tier;

              return (
                <motion.div
                  key={plan.tier}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: idx * 0.1 }}
                >
                  <Card
                    className={`p-6 h-full flex flex-col ${
                      plan.highlight
                        ? "bg-primary/10 border-primary shadow-glow"
                        : "bg-card/80 backdrop-blur-sm border-border"
                    }`}
                  >
                    {plan.highlight && (
                      <Badge className="self-start mb-4 bg-primary">Most Popular</Badge>
                    )}
                    {isCurrent && (
                      <Badge variant="secondary" className="self-start mb-4">
                        Current Plan
                      </Badge>
                    )}

                    <div className="flex items-center gap-3 mb-4">
                      <Icon className={`h-8 w-8 ${plan.color}`} />
                      <div>
                        <h3 className="text-2xl font-bold">{plan.name}</h3>
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-bold">{plan.price}</span>
                          <span className="text-muted-foreground">/{plan.period}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 mb-4 flex-1">
                      {plan.features.map((feature, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                          <span className="text-sm">{feature}</span>
                        </div>
                      ))}
                    </div>

                    {plan.boltOns.length > 0 && (
                      <div className="mb-4 pt-3 border-t border-border/50">
                        <p className="text-xs text-muted-foreground mb-2 font-medium">Bolt-ons:</p>
                        {plan.boltOns.map((boltOn, i) => (
                          <p key={i} className="text-xs text-muted-foreground">• {boltOn}</p>
                        ))}
                      </div>
                    )}

                    {plan.note && (
                      <div className="mb-4 p-2 bg-secondary/20 rounded-md">
                        <p className="text-xs text-secondary font-medium">✨ {plan.note}</p>
                      </div>
                    )}

                    <Button
                      onClick={() => handleUpgrade(plan.tier, plan.priceId)}
                      disabled={isCurrent || plan.tier === "free"}
                      variant={plan.highlight ? "default" : "outline"}
                      className={plan.highlight ? "shadow-glow" : ""}
                    >
                      {isCurrent ? "Current Plan" : plan.tier === "free" ? "Current Plan" : `Upgrade to ${plan.name}`}
                    </Button>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          <Card className="mt-8 p-6 bg-card/80 backdrop-blur-sm border-border">
            <h3 className="text-xl font-bold mb-4">All Bolt-On Prices</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="space-y-1">
                <p className="font-medium">Extra Dream</p>
                <p className="text-2xl font-bold">£{BOLT_ONS.additionalDream.price.toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">per image</p>
              </div>
              <div className="space-y-1">
                <p className="font-medium">Remove Watermark</p>
                <p className="text-2xl font-bold">£{BOLT_ONS.watermarkRemoval.price.toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">per image</p>
              </div>
              <div className="space-y-1">
                <p className="font-medium">Add Face</p>
                <p className="text-2xl font-bold">£{BOLT_ONS.faceInsertion.price.toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">per image</p>
              </div>
              <div className="space-y-1">
                <p className="font-medium">Video</p>
                <p className="text-2xl font-bold">£{BOLT_ONS.videoFreePremium.price.toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">Free/Premium tier</p>
              </div>
              <div className="space-y-1">
                <p className="font-medium">Video</p>
                <p className="text-2xl font-bold">£{BOLT_ONS.videoUltra.price.toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">Ultra tier</p>
              </div>
            </div>

            <div className="mt-6 p-4 bg-muted/30 rounded-lg">
              <h4 className="font-medium mb-2">How Extra Dreams Work</h4>
              <div className="grid md:grid-cols-2 gap-4 text-sm text-muted-foreground">
                <div>
                  <p className="font-medium text-foreground">Free Members</p>
                  <p>£0.24 = watermarked image</p>
                  <p>+£0.49 to remove watermark</p>
                  <p>+£0.99 to add faces</p>
                </div>
                <div>
                  <p className="font-medium text-foreground">Premium Members</p>
                  <p>£0.24 = unwatermarked image</p>
                  <p>+£0.99 to add faces</p>
                </div>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default Subscriptions;
