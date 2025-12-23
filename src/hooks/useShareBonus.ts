import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Share, ShareResult } from "@capacitor/share";
import { Filesystem, Directory } from "@capacitor/filesystem";

const BONUS_IMAGES_PER_SHARE = 2;
const MAX_BONUS_SHARES_PER_MONTH = 10; // Max 20 bonus images per month (doubles monthly limit)

interface ShareBonusResult {
  shared: boolean;
  platform?: string;
  bonusAwarded: boolean;
  bonusImages: number;
  error?: string;
}

export function useShareBonus() {
  const { toast } = useToast();
  const [isSharing, setIsSharing] = useState(false);

  const checkEligibility = useCallback(async (): Promise<{ eligible: boolean; reason?: string; currentShares: number }> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { eligible: false, reason: "Not logged in", currentShares: 0 };
      }

      // Get profile to check tier and current bonus status
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("subscription_tier, monthly_shares_count, monthly_share_bonus_images")
        .eq("id", user.id)
        .maybeSingle();

      if (error || !profile) {
        return { eligible: false, reason: "Could not fetch profile", currentShares: 0 };
      }

      // Only free tier users get share bonuses
      if (profile.subscription_tier !== "free") {
        return { eligible: false, reason: "Bonus only for free tier", currentShares: profile.monthly_shares_count || 0 };
      }

      // Check if max shares reached for the month
      const currentShares = profile.monthly_shares_count || 0;
      if (currentShares >= MAX_BONUS_SHARES_PER_MONTH) {
        return { eligible: false, reason: "Monthly share limit reached", currentShares };
      }

      return { eligible: true, currentShares };
    } catch (err) {
      console.error("Error checking share eligibility:", err);
      return { eligible: false, reason: "Error checking eligibility", currentShares: 0 };
    }
  }, []);

  const recordShare = useCallback(async (
    dreamId: string | undefined, 
    platform: string,
    eligible: boolean
  ): Promise<{ bonusAwarded: boolean; bonusImages: number }> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { bonusAwarded: false, bonusImages: 0 };
      }

      const bonusAwarded = eligible;
      const bonusImages = eligible ? BONUS_IMAGES_PER_SHARE : 0;

      // Record the share in dream_shares table
      await supabase.from("dream_shares").insert({
        user_id: user.id,
        dream_id: dreamId || null,
        platform,
        bonus_awarded: bonusAwarded,
        bonus_images_awarded: bonusImages,
      });

      // If bonus was awarded, update the profile
      if (bonusAwarded) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("monthly_shares_count, monthly_share_bonus_images")
          .eq("id", user.id)
          .maybeSingle();

        const newShareCount = (profile?.monthly_shares_count || 0) + 1;
        const newBonusImages = (profile?.monthly_share_bonus_images || 0) + bonusImages;

        await supabase
          .from("profiles")
          .update({
            monthly_shares_count: newShareCount,
            monthly_share_bonus_images: newBonusImages,
          })
          .eq("id", user.id);
      }

      return { bonusAwarded, bonusImages };
    } catch (err) {
      console.error("Error recording share:", err);
      return { bonusAwarded: false, bonusImages: 0 };
    }
  }, []);

  const detectPlatform = useCallback((shareResult: ShareResult): string | null => {
    // iOS returns activityType which indicates the app used
    if (shareResult.activityType) {
      const activity = shareResult.activityType.toLowerCase();
      
      if (activity.includes("whatsapp")) return "whatsapp";
      if (activity.includes("instagram")) return "instagram";
      if (activity.includes("twitter") || activity.includes("com.twitter")) return "twitter";
      if (activity.includes("facebook")) return "facebook";
      if (activity.includes("message") || activity.includes("sms")) return "messages";
      if (activity.includes("mail") || activity.includes("email")) return "email";
      if (activity.includes("telegram")) return "telegram";
      if (activity.includes("snapchat")) return "snapchat";
      if (activity.includes("tiktok")) return "tiktok";
      if (activity.includes("linkedin")) return "linkedin";
      if (activity.includes("copy")) return "clipboard";
      if (activity.includes("save") || activity.includes("photo")) return "save";
      
      // Return the raw activity type if we don't recognize it
      return activity;
    }
    
    // If no activity type (Android typically), we can't determine the platform
    // but we know the share was completed
    return "unknown";
  }, []);

  const shareWithBonus = useCallback(async (
    dreamId: string | undefined,
    shareOptions: {
      title?: string;
      text?: string;
      files?: string[];
      dialogTitle?: string;
    },
    fallbackPlatform?: string
  ): Promise<ShareBonusResult> => {
    setIsSharing(true);
    
    try {
      // Check eligibility first
      const { eligible, reason, currentShares } = await checkEligibility();

      // Perform the share
      const result = await Share.share(shareOptions);
      
      // Detect platform from result
      const platform = detectPlatform(result) || fallbackPlatform || "native";
      
      // If share was cancelled, return early
      // Note: On iOS, if user cancels, Share.share typically throws an error
      // If we reach here, share was likely successful
      
      // Record the share and award bonus if eligible
      const { bonusAwarded, bonusImages } = await recordShare(dreamId, platform, eligible);

      if (bonusAwarded) {
        toast({
          title: "🎁 Bonus Earned!",
          description: `You earned ${bonusImages} extra images for sharing! (${currentShares + 1}/${MAX_BONUS_SHARES_PER_MONTH} this month)`,
        });
      }

      setIsSharing(false);
      return {
        shared: true,
        platform,
        bonusAwarded,
        bonusImages,
      };
    } catch (error: any) {
      setIsSharing(false);
      
      // "Share canceled" is a normal user action, not an error
      if (error.message === "Share canceled") {
        return {
          shared: false,
          bonusAwarded: false,
          bonusImages: 0,
        };
      }

      console.error("Share error:", error);
      return {
        shared: false,
        bonusAwarded: false,
        bonusImages: 0,
        error: error.message,
      };
    }
  }, [checkEligibility, detectPlatform, recordShare, toast]);

  const getShareStats = useCallback(async (): Promise<{
    sharesThisMonth: number;
    bonusImagesEarned: number;
    sharesRemaining: number;
    maxShares: number;
  }> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { sharesThisMonth: 0, bonusImagesEarned: 0, sharesRemaining: MAX_BONUS_SHARES_PER_MONTH, maxShares: MAX_BONUS_SHARES_PER_MONTH };
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("monthly_shares_count, monthly_share_bonus_images, subscription_tier")
        .eq("id", user.id)
        .maybeSingle();

      const sharesThisMonth = profile?.monthly_shares_count || 0;
      const bonusImagesEarned = profile?.monthly_share_bonus_images || 0;
      const sharesRemaining = Math.max(0, MAX_BONUS_SHARES_PER_MONTH - sharesThisMonth);

      return {
        sharesThisMonth,
        bonusImagesEarned,
        sharesRemaining,
        maxShares: MAX_BONUS_SHARES_PER_MONTH,
      };
    } catch (err) {
      console.error("Error getting share stats:", err);
      return { sharesThisMonth: 0, bonusImagesEarned: 0, sharesRemaining: MAX_BONUS_SHARES_PER_MONTH, maxShares: MAX_BONUS_SHARES_PER_MONTH };
    }
  }, []);

  return {
    shareWithBonus,
    checkEligibility,
    getShareStats,
    isSharing,
    BONUS_IMAGES_PER_SHARE,
    MAX_BONUS_SHARES_PER_MONTH,
  };
}
