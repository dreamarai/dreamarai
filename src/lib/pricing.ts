// Stripe Price IDs - All prices in GBP (for web payments)
export const STRIPE_PRICES = {
  // Subscriptions
  PREMIUM_MONTHLY: "price_1SZUJCApqtTDRZX8WskTRfX8", // £4.99/month
  ULTRA_MONTHLY: "price_1SZUKAApqtTDRZX80YAraO0n", // £8.99/month

  // Video bolt-ons (all Replicate cinematic) - per tier pricing
  VIDEO_FREE: "price_1Sa1s4ApqtTDRZX8cgrREyc1", // £2.99 (for free tier) - UPDATE with correct price
  VIDEO_PREMIUM: "price_1Sa1sVApqtTDRZX8xbMARbxZ", // £2.49 (for premium tier) - UPDATE with correct price
  VIDEO_ULTRA: "price_1Sa1sVApqtTDRZX8xbMARbxZ", // £1.99 (for ultra tier) - UPDATE with correct price
  
  // Other bolt-ons
  FACE_INSERTION: "price_1Sa1riApqtTDRZX8IARUDpoO", // £0.99 (pay-per-face for free tier)
};

// Subscription tiers configuration - Simplified video model
export const SUBSCRIPTION_TIERS = {
  free: {
    name: "Free",
    price: 0,
    priceId: null,
    features: [
      "50 images per month",
      "Watermarked images",
      "Access dream map",
      "Earn face insertions via streaks",
      "Ad-supported experience",
    ],
    limits: {
      imagesPerMonth: 50,
      hasWatermark: true,
      freeVideosPerMonth: 0, // No free videos
      freeFaceInsertionsPerMonth: 0, // No monthly allocation - earned via streaks only
      hasAds: true,
      hasDashboard: false,
      priorityProcessing: false,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_FREE,
    videoPrice: 2.99, // Cinematic video price for free tier
    facePriceId: STRIPE_PRICES.FACE_INSERTION,
    facePrice: 0.99,
  },
  premium: {
    name: "Premium",
    price: 4.99,
    priceId: STRIPE_PRICES.PREMIUM_MONTHLY,
    features: [
      "100 images per month",
      "High definition imaging",
      "No watermarks",
      "No ads",
      "3 free face insertions/day",
      "Mood tracking dashboard",
      "Faster processing",
    ],
    limits: {
      imagesPerMonth: 100,
      hasWatermark: false,
      freeVideosPerMonth: 0, // No free videos
      freeFaceInsertionsPerDay: 3,
      hasAds: false,
      hasDashboard: true,
      priorityProcessing: true,
      hdImaging: true,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_PREMIUM,
    videoPrice: 2.49, // Cinematic video price for premium tier
    facePriceId: null, // Free for premium
    facePrice: 0,
  },
  ultra: {
    name: "Ultra",
    price: 8.99,
    priceId: STRIPE_PRICES.ULTRA_MONTHLY,
    features: [
      "Unlimited images",
      "High definition imaging",
      "Unlimited face insertions",
      "2 free cinematic videos/month",
      "Premium video quality",
      "Priority queue",
      "Full dream analytics",
      "Early access to features",
      "Lucid dream continuation",
    ],
    limits: {
      imagesPerMonth: 999999, // Unlimited (fair use)
      hasWatermark: false,
      freeVideosPerMonth: 2, // 2 free Replicate videos
      freeFaceInsertionsPerDay: 999999, // Unlimited
      hasAds: false,
      hasDashboard: true,
      priorityProcessing: true,
      hdImaging: true,
      premiumVideoQuality: true,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_ULTRA,
    videoPrice: 1.99, // Cinematic video price for ultra tier (after free videos used)
    facePriceId: null, // Free for ultra
    facePrice: 0,
  },
};

// Bolt-on configurations - All videos are now Replicate cinematic
export const BOLT_ONS = {
  videoFree: {
    name: "Cinematic Video",
    description: "Create a cinematic video from your dream",
    price: 2.99,
    priceId: STRIPE_PRICES.VIDEO_FREE,
    tier: "free",
  },
  videoPremium: {
    name: "Cinematic Video",
    description: "Create a cinematic video from your dream",
    price: 2.49,
    priceId: STRIPE_PRICES.VIDEO_PREMIUM,
    tier: "premium",
  },
  videoUltra: {
    name: "Cinematic Video",
    description: "Create a cinematic video from your dream",
    price: 1.99,
    priceId: STRIPE_PRICES.VIDEO_ULTRA,
    tier: "ultra",
  },
  faceInsertion: {
    name: "Add Your Face",
    description: "Insert your face into this dream image",
    price: 0.99,
    priceId: STRIPE_PRICES.FACE_INSERTION,
    tier: "free", // Only free tier pays for this
  },
};

// Helper to get video price for a tier
export function getVideoPriceForTier(tier: string) {
  const tierConfig = SUBSCRIPTION_TIERS[tier as keyof typeof SUBSCRIPTION_TIERS];
  return tierConfig ? { price: tierConfig.videoPrice, priceId: tierConfig.videoPriceId } : { price: 2.99, priceId: STRIPE_PRICES.VIDEO_FREE };
}

// Helper to check if user should see ads
export function shouldShowAds(tier: string): boolean {
  const tierConfig = SUBSCRIPTION_TIERS[tier as keyof typeof SUBSCRIPTION_TIERS];
  return tierConfig?.limits?.hasAds ?? true;
}

// Helper to check if user has dashboard access
export function hasDashboardAccess(tier: string): boolean {
  const tierConfig = SUBSCRIPTION_TIERS[tier as keyof typeof SUBSCRIPTION_TIERS];
  return tierConfig?.limits?.hasDashboard ?? false;
}

// Helper to check if user has free videos remaining
export function hasFreeVideos(tier: string): boolean {
  return tier === 'ultra'; // Only Ultra gets free videos
}
