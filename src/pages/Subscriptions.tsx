import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { invokeFunctionWithRetry } from "@/lib/invokeWithRetry";
import { navigateToExternal } from "@/lib/navigateToExternal";
import { ExternalCheckoutFallbackDialog } from "@/components/ExternalCheckoutFallbackDialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Crown, Sparkles, Zap, Video, User, Settings2, ExternalLink, AlertCircle, Calendar, Star, Image, Users, Clock, Share2, Gift } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { usePlatform } from "@/hooks/usePlatform";
import { purchaseProduct, IAP_PRODUCTS } from "@/lib/iap";
import { SUBSCRIPTION_TIERS, BOLT_ONS, IMAGE_PACKS, FACE_PACKS } from "@/lib/pricing";
import { ImagePackPurchase } from "@/components/ImagePackPurchase";
import { FacePackCountdown } from "@/components/FacePackCountdown";
import { triggerPurchaseConfetti } from "@/lib/confetti";
import { useShareBonus } from "@/hooks/useShareBonus";

type BillingPeriod = "annual" | "monthly";

const Subscriptions = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { isNative, isIOS } = usePlatform();
  const [currentTier, setCurrentTier] = useState<string>("free");
  const [loading, setLoading] = useState(true);
  const [monthlyUsed, setMonthlyUsed] = useState(0);
  const [monthlyLimit, setMonthlyLimit] = useState(SUBSCRIPTION_TIERS.free.limits.imagesPerMonth);
  const [extraImages, setExtraImages] = useState(0);
  const [shareBonusImages, setShareBonusImages] = useState(0);
  const [sharesThisMonth, setSharesThisMonth] = useState(0);
  const [coachUsed, setCoachUsed] = useState(0);
  const [dailyFacesUsed, setDailyFacesUsed] = useState(0);
  const [freeVideosRemaining, setFreeVideosRemaining] = useState(0);
  const [managingPortal, setManagingPortal] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [subscriptionEndDate, setSubscriptionEndDate] = useState<string | null>(null);
  const [scheduledTier, setScheduledTier] = useState<string | null>(null);
  const [cancelAtPeriodEnd, setCancelAtPeriodEnd] = useState(false);
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>("monthly");
  const [showImagePackModal, setShowImagePackModal] = useState(false);
  const [facePackExpiresAt, setFacePackExpiresAt] = useState<string | null>(null);
  const [purchasingFacePack, setPurchasingFacePack] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [checkoutHelpOpen, setCheckoutHelpOpen] = useState(false);
  
  const { getShareStats, BONUS_IMAGES_PER_SHARE, MAX_BONUS_SHARES_PER_MONTH } = useShareBonus();

  useEffect(() => {
    fetchProfile();
    
    const boltOnSuccess = searchParams.get("bolt_on_success");
    if (boltOnSuccess === "video") {
      handleVideoPurchaseSuccess();
    }
    
    const facePackSuccess = searchParams.get("face_pack_success");
    if (facePackSuccess) {
      handleFacePackPurchaseSuccess(facePackSuccess);
    }
  }, [searchParams]);


  const handleFacePackPurchaseSuccess = async (packType: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (user) {
      // Update profile based on pack type since webhook may be delayed
      if (packType === "single") {
        // Single face insertion - unlock feature and give 1 credit
        await supabase
          .from("profiles")
          .update({ 
            face_feature_unlocked: true,
            streak_face_insertions: 1
          })
          .eq("id", user.id);
      } else {
        // Time-limited face pack - set expiry
        const durationHours = packType === "day" ? 24 : packType === "week" ? 168 : 720;
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + durationHours);
        
        await supabase
          .from("profiles")
          .update({ 
            face_pack_expires_at: expiresAt.toISOString(),
            face_feature_unlocked: true
          })
          .eq("id", user.id);
      }
    }
    
    triggerPurchaseConfetti();
    
    toast({
      title: "Face pack activated! 🎭",
      description: packType === "single" 
        ? "You have 1 face insertion credit available." 
        : `Your ${packType} pass is now active.`,
      duration: 8000,
    });
    
    window.history.replaceState({}, '', '/subscriptions');
    await fetchProfile();
  };

  const handleVideoPurchaseSuccess = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from("profiles")
        .update({ video_feature_unlocked: true })
        .eq("id", user.id);
      
      triggerPurchaseConfetti();
      
      toast({
        title: "Video credit unlocked! 🎬",
        description: "Go to your dreams to generate a cinematic video.",
        duration: 8000,
      });
      
      window.history.replaceState({}, '', '/subscriptions');
    }
  };

  const syncSubscriptionStatus = async () => {
    try {
      setSyncing(true);
      console.log("[Subscriptions] Syncing subscription status with Stripe...");
      
      const { data, error } = await supabase.functions.invoke("check-subscription");
      
      if (error) {
        console.error("[Subscriptions] Sync error:", error);
        return null;
      }
      
      if (data?.synced) {
        console.log("[Subscriptions] Synced data:", data);
        
        if (data.subscription_end) {
          setSubscriptionEndDate(data.subscription_end);
        }
        if (data.cancel_at_period_end !== undefined) {
          setCancelAtPeriodEnd(data.cancel_at_period_end);
        }
        if (data.scheduled_tier) {
          setScheduledTier(data.scheduled_tier);
        }
        
        return data.subscription_tier;
      }
      
      return null;
    } catch (error) {
      console.error("[Subscriptions] Sync failed:", error);
      return null;
    } finally {
      setSyncing(false);
    }
  };

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      const syncedTier = await syncSubscriptionStatus();

      const { data } = await supabase
        .from("profiles")
        .select("subscription_tier, monthly_generations_used, monthly_coach_analyses_used, daily_face_insertions_used, last_face_insertion_date, face_pack_expires_at, extra_images, monthly_share_bonus_images, monthly_shares_count, free_videos_remaining")
        .eq("id", user.id)
        .single();

      if (data) {
        const tier = syncedTier || data.subscription_tier || "free";
        setCurrentTier(tier);
        setMonthlyUsed(data.monthly_generations_used || 0);
        setCoachUsed(data.monthly_coach_analyses_used || 0);
        setExtraImages(data.extra_images || 0);
        setShareBonusImages(data.monthly_share_bonus_images || 0);
        setSharesThisMonth(data.monthly_shares_count || 0);
        setFreeVideosRemaining(data.free_videos_remaining || 0);
        
        // Check if daily face insertions should reset (new day)
        const today = new Date().toISOString().split('T')[0];
        const lastInsertDate = data.last_face_insertion_date;
        if (lastInsertDate !== today) {
          setDailyFacesUsed(0);
        } else {
          setDailyFacesUsed(data.daily_face_insertions_used || 0);
        }
        
        // Check face pack expiry
        if (data.face_pack_expires_at) {
          const expiry = new Date(data.face_pack_expires_at);
          if (expiry > new Date()) {
            setFacePackExpiresAt(data.face_pack_expires_at);
          } else {
            setFacePackExpiresAt(null);
          }
        } else {
          setFacePackExpiresAt(null);
        }
        
        // Set monthly limit from pricing config
        const tierKey = tier as keyof typeof SUBSCRIPTION_TIERS;
        const tierConfig = SUBSCRIPTION_TIERS[tierKey] || SUBSCRIPTION_TIERS.free;
        setMonthlyLimit(tierConfig.limits.imagesPerMonth);
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFacePackPurchase = async (packType: string, priceId: string) => {
    // Open a new tab immediately (user gesture) to avoid popup blockers after async work.
    const popup = !isNative ? window.open("about:blank", "_blank", "noopener,noreferrer") : null;

    try {
      setPurchasingFacePack(true);

      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        toast({
          title: "Not authenticated",
          description: "Please log in to purchase a face pack",
          variant: "destructive",
        });
        navigate("/auth");
        popup?.close();
        return;
      }

      const data = await invokeFunctionWithRetry<{ url: string }>(
        "purchase-face-pack",
        { body: { priceId, packType } },
        { retries: 2, initialDelayMs: 600 }
      );

      if (data?.url) {
        // Always show a manual fallback (helps when Stripe gets stuck on iOS / in-app browsers)
        setCheckoutUrl(data.url);
        setCheckoutHelpOpen(true);

        // Prefer the pre-opened tab; fall back to navigation helpers.
        if (popup && !popup.closed) {
          popup.location.href = data.url;
        } else {
          navigateToExternal(data.url);
        }
      } else {
        popup?.close();
      }
    } catch (error) {
      popup?.close();
      console.error("Face pack purchase error:", error);
      toast({
        title: "Purchase error",
        description: "Failed to start checkout process. Please try again.",
        variant: "destructive",
      });
    } finally {
      setPurchasingFacePack(false);
    }
  };

  const plans = [
    {
      tier: "free",
      name: "Free",
      icon: Sparkles,
      color: "text-muted-foreground",
      features: SUBSCRIPTION_TIERS.free.features,
      boltOns: [
        `Cinematic videos: £${SUBSCRIPTION_TIERS.free.videoPrice.toFixed(2)} each`,
        `Face insertions: £${SUBSCRIPTION_TIERS.free.facePrice.toFixed(2)} each or buy a pass`,
      ],
      note: "Log dreams daily for 3+ days to earn 1 free face insertion per day",
    },
    {
      tier: "premium",
      name: "Premium",
      icon: Zap,
      color: "text-secondary",
      features: SUBSCRIPTION_TIERS.premium.features,
      boltOns: [
        `Cinematic videos: £${SUBSCRIPTION_TIERS.premium.videoPrice.toFixed(2)} each`,
      ],
      note: "Face insertion included with your subscription",
      popular: true,
    },
    {
      tier: "ultra",
      name: "Ultra",
      icon: Crown,
      color: "text-primary",
      features: SUBSCRIPTION_TIERS.ultra.features,
      boltOns: [
        `Additional videos: £${SUBSCRIPTION_TIERS.ultra.videoPrice.toFixed(2)} each`,
      ],
    },
  ];

  const getPriceForPlan = (tier: string) => {
    const tierConfig = SUBSCRIPTION_TIERS[tier as keyof typeof SUBSCRIPTION_TIERS];
    if (tier === "free") return { price: "£0", period: "forever", priceId: null };
    
    if (billingPeriod === "annual") {
      return {
        price: `£${tierConfig.annualPrice?.toFixed(2)}`,
        period: "year",
        priceId: tierConfig.annualPriceId,
        monthlyEquivalent: (tierConfig.annualPrice! / 12).toFixed(2),
        savings: tierConfig.annualSavings,
      };
    }
    return {
      price: `£${tierConfig.monthlyPrice?.toFixed(2)}`,
      period: "month",
      priceId: tierConfig.monthlyPriceId,
    };
  };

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

  const handleNativeIAP = async (tier: string, isAnnual: boolean = false) => {
    try {
      let productId: string;
      
      if (tier === "premium") {
        productId = isAnnual 
          ? (isIOS ? IAP_PRODUCTS.premiumAnnual.ios : IAP_PRODUCTS.premiumAnnual.android)
          : (isIOS ? IAP_PRODUCTS.premiumMonthly.ios : IAP_PRODUCTS.premiumMonthly.android);
      } else if (tier === "ultra") {
        productId = isAnnual 
          ? (isIOS ? IAP_PRODUCTS.ultraAnnual.ios : IAP_PRODUCTS.ultraAnnual.android)
          : (isIOS ? IAP_PRODUCTS.ultraMonthly.ios : IAP_PRODUCTS.ultraMonthly.android);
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

    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { priceId },
      });

      if (error) throw error;

      if (data?.url) {
        // Show fallback dialog first, then navigate
        setCheckoutUrl(data.url);
        setCheckoutHelpOpen(true);
        
        // Small delay to ensure dialog is visible before redirect attempt
        setTimeout(() => {
          navigateToExternal(data.url);
        }, 100);
      }
    } catch (error) {
      console.error("Checkout error:", error);
      toast({
        title: "Checkout error",
        description: "Failed to start checkout. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleManageSubscription = async () => {
    if (isNative) {
      toast({
        title: "Manage via Device Settings",
        description: isIOS 
          ? "Go to Settings → Apple ID → Subscriptions to manage your plan"
          : "Go to Play Store → Payments & Subscriptions → Subscriptions",
        duration: 8000,
      });
      return;
    }

    try {
      setManagingPortal(true);
      const { data, error } = await supabase.functions.invoke("customer-portal");

      if (error) throw error;

      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch (error) {
      console.error("Error opening customer portal:", error);
      toast({
        title: "Error",
        description: "Failed to open subscription management. Please try again.",
        variant: "destructive",
      });
    } finally {
      setManagingPortal(false);
    }
  };

  const isAtLimit = monthlyUsed >= monthlyLimit && currentTier !== "ultra";
  const generationsRemaining = Math.max(0, monthlyLimit - monthlyUsed);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-nebula flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-nebula p-4 pt-safe">
      <ExternalCheckoutFallbackDialog
        open={checkoutHelpOpen}
        url={checkoutUrl}
        onOpenChange={setCheckoutHelpOpen}
        title="Checkout link"
        description="If the Stripe page is stuck loading on iPhone, tap Open checkout or copy the link and open it in Safari."
      />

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

          {/* Billing Period Toggle */}
          <div className="flex justify-center mb-8">
            <div className="inline-flex items-center bg-card/80 backdrop-blur-sm rounded-full p-1 border border-border">
              <button
                onClick={() => setBillingPeriod("annual")}
                className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all ${
                  billingPeriod === "annual"
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Annual
                <Badge className="ml-2 bg-green-500/20 text-green-400 border-green-500/30 text-xs">
                  2 months free
                </Badge>
              </button>
              <button
                onClick={() => setBillingPeriod("monthly")}
                className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all ${
                  billingPeriod === "monthly"
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          {/* Usage Status */}
          <Card className="mb-6 p-4 bg-card/80 backdrop-blur-sm border-border">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex flex-wrap gap-8">
                {/* Image Usage */}
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm text-muted-foreground">Images</p>
                    {syncing && (
                      <Badge variant="outline" className="text-xs py-0 animate-pulse">
                        Syncing...
                      </Badge>
                    )}
                  </div>
                  <p className="text-2xl font-bold">
                    {currentTier === "ultra" ? "∞" : `${monthlyUsed} / ${monthlyLimit}`}
                    <span className="text-base font-normal text-muted-foreground ml-2">
                      {currentTier === "ultra" ? "unlimited" : "used"}
                    </span>
                  </p>
                </div>

                {/* Earned Images - always show for free users, or when they have bonus images */}
                {(currentTier === "free" || extraImages > 0 || shareBonusImages > 0) && (
                  <div>
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Gift className="h-3 w-3 text-green-400" />
                      Earned Images
                    </p>
                    <p className="text-2xl font-bold text-green-400">
                      +{extraImages + shareBonusImages}
                      <span className="text-base font-normal text-green-400/70 ml-2">bonus</span>
                    </p>
                    {(extraImages > 0 || shareBonusImages > 0) && (
                      <p className="text-xs text-muted-foreground">
                        {extraImages > 0 && `${extraImages} purchased`}
                        {extraImages > 0 && shareBonusImages > 0 && " + "}
                        {shareBonusImages > 0 && `${shareBonusImages} from shares`}
                      </p>
                    )}
                  </div>
                )}
                <div>
                  <p className="text-sm text-muted-foreground">Dream Coach</p>
                  <p className="text-2xl font-bold">
                    {currentTier === "free" ? (
                      <>
                        {coachUsed} / 3
                        <span className="text-base font-normal text-muted-foreground ml-2">used</span>
                      </>
                    ) : (
                      <>
                        ∞
                        <span className="text-base font-normal text-muted-foreground ml-2">unlimited</span>
                      </>
                    )}
                  </p>
                </div>

                {/* Face Insertions - Premium users */}
                {currentTier === "premium" && (
                  <div>
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      Faces Today
                    </p>
                    <p className="text-2xl font-bold">
                      {Math.max(0, 3 - dailyFacesUsed)} / 3
                      <span className="text-base font-normal text-muted-foreground ml-2">remaining</span>
                    </p>
                    <p className="text-xs text-muted-foreground">Resets at midnight</p>
                  </div>
                )}

                {/* Face Insertions - Ultra users */}
                {currentTier === "ultra" && (
                  <div>
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      Face Insertions
                    </p>
                    <p className="text-2xl font-bold">
                      ∞
                      <span className="text-base font-normal text-muted-foreground ml-2">unlimited</span>
                    </p>
                  </div>
                )}

                {/* Free Videos - Ultra users */}
                {currentTier === "ultra" && (
                  <div>
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Video className="h-3 w-3" />
                      Free Videos
                    </p>
                    <p className="text-2xl font-bold">
                      {freeVideosRemaining} / 2
                      <span className="text-base font-normal text-muted-foreground ml-2">this month</span>
                    </p>
                    <p className="text-xs text-muted-foreground">Resets with billing cycle</p>
                  </div>
                )}
              </div>
              
              {isAtLimit && (
                <Badge variant="destructive" className="text-sm py-1">
                  Upgrade to continue generating
                </Badge>
              )}
              
              {!isAtLimit && generationsRemaining <= 5 && currentTier !== "ultra" && (
                <Badge variant="outline" className="text-yellow-500 border-yellow-500/50">
                  {generationsRemaining} images left this month
                </Badge>
              )}

              {currentTier === "free" && coachUsed >= 3 && (
                <Badge variant="outline" className="text-yellow-500 border-yellow-500/50">
                  Dream Coach limit reached
                </Badge>
              )}
            </div>

            {currentTier !== "free" && subscriptionEndDate && !cancelAtPeriodEnd && (
              <div className="mt-4 pt-4 border-t border-border/50 flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>
                  Next billing & usage reset:{" "}
                  <span className="font-medium text-foreground">
                    {new Date(subscriptionEndDate).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                </span>
              </div>
            )}
          </Card>

          {/* Share Bonus Section - Free tier only */}
          {currentTier === "free" && (
            <Card className="mb-6 p-4 bg-gradient-to-r from-green-500/10 to-emerald-500/10 border-green-500/30">
              <div className="flex items-start justify-between flex-wrap gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-green-500/20 rounded-full">
                    <Gift className="h-5 w-5 text-green-400" />
                  </div>
                  <div>
                    <p className="font-medium text-green-400 flex items-center gap-2">
                      Earn Free Images by Sharing!
                      <Badge variant="outline" className="text-green-400 border-green-500/30 bg-green-500/10 text-xs">
                        Free Tier Bonus
                      </Badge>
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Share your dreams to WhatsApp, Instagram, X, or other apps and earn <span className="font-medium text-green-400">{BONUS_IMAGES_PER_SHARE} bonus images</span> per successful share.
                    </p>
                    <div className="mt-3 flex items-center gap-4 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Share2 className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">
                          <span className="font-medium text-foreground">{sharesThisMonth}</span>
                          <span className="text-muted-foreground"> / {MAX_BONUS_SHARES_PER_MONTH} shares this month</span>
                        </span>
                      </div>
                      {shareBonusImages > 0 && (
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-green-400" />
                          <span className="text-sm font-medium text-green-400">
                            +{shareBonusImages} bonus images earned!
                          </span>
                        </div>
                      )}
                    </div>
                    {sharesThisMonth < MAX_BONUS_SHARES_PER_MONTH && (
                      <p className="text-xs text-muted-foreground mt-2">
                        You can earn up to <span className="font-medium">{(MAX_BONUS_SHARES_PER_MONTH - sharesThisMonth) * BONUS_IMAGES_PER_SHARE} more images</span> this month
                      </p>
                    )}
                    {sharesThisMonth >= MAX_BONUS_SHARES_PER_MONTH && (
                      <p className="text-xs text-yellow-400 mt-2">
                        ✓ You've reached the maximum shares for this month. Resets on your billing anniversary.
                      </p>
                    )}
                  </div>
                </div>
                <Button 
                  variant="outline" 
                  onClick={() => navigate("/dreams")}
                  className="border-green-500/50 hover:bg-green-500/10 text-green-400"
                >
                  <Share2 className="h-4 w-4 mr-2" />
                  Share a Dream
                </Button>
              </div>
            </Card>
          )}


          {currentTier !== "free" && (
            <Card className="mb-6 p-4 bg-gradient-to-r from-primary/10 to-accent/10 border-primary/30">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-3">
                  <Settings2 className="h-5 w-5 text-primary" />
                  <div>
                    <p className="font-medium">Manage Your Subscription</p>
                    <p className="text-sm text-muted-foreground">
                      {isNative 
                        ? `Manage via ${isIOS ? 'App Store' : 'Play Store'} settings`
                        : "Update payment, change plan, or cancel"}
                    </p>
                  </div>
                </div>
                <Button 
                  variant="outline" 
                  onClick={handleManageSubscription}
                  disabled={managingPortal}
                  className="border-primary/50 hover:bg-primary/10"
                >
                  {managingPortal ? (
                    "Opening..."
                  ) : (
                    <>
                      <ExternalLink className="h-4 w-4 mr-2" />
                      {isNative ? "How to Manage" : "Manage Subscription"}
                    </>
                  )}
                </Button>
              </div>
            </Card>
          )}

          {/* Cancellation/Downgrade Notice */}
          {(cancelAtPeriodEnd || scheduledTier) && subscriptionEndDate && (
            <Card className="mb-6 p-4 bg-yellow-500/10 border-yellow-500/30">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-yellow-400">
                    {cancelAtPeriodEnd 
                      ? "Subscription Cancelled" 
                      : scheduledTier 
                        ? `Downgrading to ${scheduledTier.charAt(0).toUpperCase() + scheduledTier.slice(1)}` 
                        : "Subscription Change Pending"}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    You'll continue to have full {currentTier} access until{" "}
                    <span className="font-medium text-foreground">
                      {new Date(subscriptionEndDate).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                    . No refunds for the remaining period.
                  </p>
                  {!isNative && (
                    <Button 
                      variant="link" 
                      className="text-yellow-400 p-0 h-auto mt-2"
                      onClick={handleManageSubscription}
                    >
                      Reactivate subscription →
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          )}

          <div className="grid md:grid-cols-3 gap-6">
            {plans.map((plan, idx) => {
              const Icon = plan.icon;
              const isCurrent = currentTier === plan.tier;
              const pricing = getPriceForPlan(plan.tier);

              return (
                <motion.div
                  key={plan.tier}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: idx * 0.1 }}
                >
                  <Card
                    className={`p-6 h-full flex flex-col relative ${
                      plan.popular && !isCurrent
                        ? "bg-secondary/10 border-secondary shadow-lg ring-2 ring-secondary/50"
                        : isCurrent
                          ? "bg-green-500/5 border-green-500/30"
                          : "bg-card/80 backdrop-blur-sm border-border"
                    }`}
                  >
                    {plan.popular && !isCurrent && (
                      <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-secondary text-secondary-foreground px-4 py-1">
                        <Star className="h-3 w-3 mr-1 fill-current" />
                        Most Popular
                      </Badge>
                    )}
                    {isCurrent && (
                      <Badge className="self-start mb-4 bg-green-500/20 text-green-400 border-green-500/30">
                        Your Plan
                      </Badge>
                    )}

                    <div className="flex items-center gap-3 mb-4 mt-2">
                      <Icon className={`h-8 w-8 ${plan.color}`} />
                      <div>
                        <h3 className="text-2xl font-bold">{plan.name}</h3>
                      </div>
                    </div>

                    {/* Pricing Display */}
                    <div className="mb-4">
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-bold">{pricing.price}</span>
                        <span className="text-muted-foreground">/{pricing.period}</span>
                      </div>
                      
                      {plan.tier !== "free" && billingPeriod === "annual" && pricing.monthlyEquivalent && (
                        <div className="mt-2 space-y-1">
                          <p className="text-sm text-muted-foreground">
                            Just £{pricing.monthlyEquivalent}/month
                          </p>
                          <Badge variant="outline" className="text-green-400 border-green-500/30 bg-green-500/10">
                            Save £{pricing.savings?.toFixed(2)} per year
                          </Badge>
                        </div>
                      )}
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
                        <p className="text-xs text-muted-foreground mb-2 font-medium">Pay-per-use:</p>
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
                      onClick={() => handleUpgrade(plan.tier, pricing.priceId)}
                      disabled={isCurrent || (plan.tier === "free" && currentTier !== "free")}
                      variant={plan.popular ? "secondary" : "outline"}
                      className={plan.popular ? "shadow-md" : ""}
                    >
                      {isCurrent 
                        ? "Current Plan" 
                        : plan.tier === "free" 
                          ? (currentTier === "free" ? "Current Plan" : "Free Tier")
                          : `Upgrade to ${plan.name}`
                      }
                    </Button>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* Image Packs Section */}
          <Card className="mt-8 p-6 bg-gradient-to-br from-primary/5 to-accent/5 border-primary/20">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Image className="h-5 w-5 text-primary" />
                  Need More Images?
                </h3>
                <p className="text-sm text-muted-foreground">Buy image packs anytime - no subscription required</p>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-3 rounded-lg bg-card/50 border border-border">
                <p className="font-medium">Single</p>
                <p className="text-2xl font-bold text-primary">£0.24</p>
                <p className="text-xs text-muted-foreground mb-2">1 image</p>
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="w-full"
                  onClick={() => setShowImagePackModal(true)}
                >
                  Buy
                </Button>
              </div>
              <div className="p-3 rounded-lg bg-secondary/10 border border-secondary/30 relative">
                <Badge className="absolute -top-2 -right-2 bg-secondary text-xs">Popular</Badge>
                <p className="font-medium">Essential Pack</p>
                <p className="text-2xl font-bold text-primary">£0.99</p>
                <p className="text-xs text-muted-foreground mb-2">10 images</p>
                <Button 
                  size="sm" 
                  variant="secondary" 
                  className="w-full"
                  onClick={() => setShowImagePackModal(true)}
                >
                  Buy
                </Button>
              </div>
              <div className="p-3 rounded-lg bg-card/50 border border-border">
                <p className="font-medium">Value Pack</p>
                <p className="text-2xl font-bold text-primary">£1.99</p>
                <p className="text-xs text-muted-foreground mb-2">25 images</p>
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="w-full"
                  onClick={() => setShowImagePackModal(true)}
                >
                  Buy
                </Button>
              </div>
              <div className="p-3 rounded-lg bg-primary/10 border border-primary/30 relative">
                <Badge className="absolute -top-2 -right-2 bg-primary text-xs">Best Value</Badge>
                <p className="font-medium">Power Pack</p>
                <p className="text-2xl font-bold text-primary">£3.99</p>
                <p className="text-xs text-muted-foreground mb-2">60 images</p>
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="w-full border-primary/50 hover:bg-primary/10"
                  onClick={() => setShowImagePackModal(true)}
                >
                  Buy
                </Button>
              </div>
            </div>
          </Card>

          {/* Face Packs Section - Only for Free/Premium users */}
          {currentTier !== "ultra" && (
            <Card className="mt-8 p-6 bg-gradient-to-br from-accent/5 to-secondary/5 border-accent/20">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xl font-bold flex items-center gap-2">
                    <Users className="h-5 w-5 text-accent" />
                    Face Insertion Packs
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Add your face to dream images - buy single or unlimited passes
                  </p>
                </div>
                <FacePackCountdown expiresAt={facePackExpiresAt} variant="badge" />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-3 rounded-lg bg-card/50 border border-border">
                  <p className="font-medium">Single</p>
                  <p className="text-2xl font-bold text-accent">£{FACE_PACKS.single.price.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mb-2">1 insertion</p>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="w-full"
                    disabled={purchasingFacePack}
                    onClick={() => handleFacePackPurchase("single", FACE_PACKS.single.priceId)}
                  >
                    Buy
                  </Button>
                </div>
                <div className="p-3 rounded-lg bg-card/50 border border-border">
                  <p className="font-medium">Day Pass</p>
                  <p className="text-2xl font-bold text-accent">£{FACE_PACKS.day.price.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mb-2">24 hours unlimited</p>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="w-full"
                    disabled={purchasingFacePack}
                    onClick={() => handleFacePackPurchase("day", FACE_PACKS.day.priceId)}
                  >
                    Buy
                  </Button>
                </div>
                <div className="p-3 rounded-lg bg-secondary/10 border border-secondary/30 relative">
                  <Badge className="absolute -top-2 -right-2 bg-secondary text-xs">Popular</Badge>
                  <p className="font-medium">Week Pass</p>
                  <p className="text-2xl font-bold text-accent">£{FACE_PACKS.week.price.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mb-2">7 days unlimited</p>
                  <Button 
                    size="sm" 
                    variant="secondary" 
                    className="w-full"
                    disabled={purchasingFacePack}
                    onClick={() => handleFacePackPurchase("week", FACE_PACKS.week.priceId)}
                  >
                    Buy
                  </Button>
                </div>
                <div className="p-3 rounded-lg bg-accent/10 border border-accent/30 relative">
                  <Badge className="absolute -top-2 -right-2 bg-accent text-xs">Best Value</Badge>
                  <p className="font-medium">Month Pass</p>
                  <p className="text-2xl font-bold text-accent">£{FACE_PACKS.month.price.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mb-2">30 days unlimited</p>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="w-full border-accent/50 hover:bg-accent/10"
                    disabled={purchasingFacePack}
                    onClick={() => handleFacePackPurchase("month", FACE_PACKS.month.priceId)}
                  >
                    Buy
                  </Button>
                </div>
              </div>
            </Card>
          )}

          <Card className="mt-8 p-6 bg-card/80 backdrop-blur-sm border-border">
            <h3 className="text-xl font-bold mb-4">Video Pricing</h3>
            <p className="text-sm text-muted-foreground mb-4">Cinematic quality dream videos with real motion</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-card/50 border border-border space-y-2">
                <div className="flex items-center gap-2">
                  <Video className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium">Free Tier</p>
                </div>
                <p className="text-2xl font-bold text-primary">£{BOLT_ONS.videoFree.price.toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">Per video</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/10 border border-secondary/30 space-y-2">
                <div className="flex items-center gap-2">
                  <Video className="h-4 w-4 text-secondary" />
                  <p className="font-medium">Premium Tier</p>
                </div>
                <p className="text-2xl font-bold text-primary">£{BOLT_ONS.videoPremium.price.toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">Per video</p>
              </div>
              <div className="p-4 rounded-lg bg-primary/10 border border-primary/30 space-y-2">
                <div className="flex items-center gap-2">
                  <Video className="h-4 w-4 text-primary" />
                  <p className="font-medium">Ultra Tier</p>
                </div>
                <p className="text-2xl font-bold text-primary">£{BOLT_ONS.videoUltra.price.toFixed(2)}</p>
                <p className="text-sm text-muted-foreground">After 2 free/month</p>
              </div>
            </div>
          </Card>

          {/* Image Pack Purchase Modal */}
          <ImagePackPurchase
            open={showImagePackModal}
            onOpenChange={setShowImagePackModal}
            userTier={currentTier as "free" | "premium" | "ultra"}
            onPurchaseSuccess={() => fetchProfile()}
          />
        </motion.div>
      </div>
    </div>
  );
};

export default Subscriptions;
