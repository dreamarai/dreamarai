// Stripe Price IDs - All prices in GBP (for web payments)
export const STRIPE_PRICES = {
  // Annual Subscriptions (2 months free)
  PREMIUM_ANNUAL: "price_1ScbJFApqtTDRZX8kAONLihp", // £49.90/year (save £9.98)
  ULTRA_ANNUAL: "price_1ScbJYApqtTDRZX8IpBnpnM2", // £89.90/year (save £17.98)

  // Monthly Subscriptions
  PREMIUM_MONTHLY: "price_1SZUJCApqtTDRZX8WskTRfX8", // £4.99/month
  ULTRA_MONTHLY: "price_1SZUKAApqtTDRZX80YAraO0n", // £8.99/month

  // Video bolt-ons (all Replicate cinematic) - per tier pricing
  VIDEO_FREE: "price_1Sa1s4ApqtTDRZX8cgrREyc1", // £2.99 (for free tier)
  VIDEO_PREMIUM: "price_1Sa1sVApqtTDRZX8xbMARbxZ", // £2.49 (for premium tier)
  VIDEO_ULTRA: "price_1Sa1sVApqtTDRZX8xbMARbxZ", // £1.99 (for ultra tier)
  
  // Other bolt-ons
  FACE_INSERTION: "price_1Sa1riApqtTDRZX8IARUDpoO", // £0.99 (pay-per-face for free tier)
  DREAM_COACH_ANALYSIS: "price_1Se1mdApqtTDRZX8WtRmYP5f", // £0.99 (single analysis for free tier)
  
  // Image packs
  IMAGE_SINGLE: "price_1SdKMyApqtTDRZX8A0hPfhQh", // £0.24 (single image)
  IMAGE_PACK_10: "price_1SdKNAApqtTDRZX84aSDNB3s", // £0.99 (Impulse Pack - 10 images)
  IMAGE_PACK_25: "price_1SdKNLApqtTDRZX8li6GKwmD", // £1.99 (Value Pack - 25 images)
  IMAGE_PACK_60: "price_1SdKNuApqtTDRZX8bXhucxiv", // £3.99 (Power Pack - 60 images)
};

// Subscription tiers configuration - Simplified video model
export const SUBSCRIPTION_TIERS = {
  free: {
    name: "Free",
    monthlyPrice: 0,
    annualPrice: 0,
    annualSavings: 0,
    monthlyPriceId: null,
    annualPriceId: null,
    features: [
      "20 images per month",
      "Watermarked images",
      "3 Dream Coach analyses/month",
      "Access dream map",
      "Earn face insertions via streaks",
      "Ad-supported experience",
    ],
    limits: {
      imagesPerMonth: 20,
      hasWatermark: true,
      freeVideosPerMonth: 0,
      freeFaceInsertionsPerMonth: 0,
      coachAnalysesPerMonth: 3,
      hasAds: true,
      hasDashboard: false,
      priorityProcessing: false,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_FREE,
    videoPrice: 2.99,
    facePriceId: STRIPE_PRICES.FACE_INSERTION,
    facePrice: 0.99,
  },
  premium: {
    name: "Premium",
    monthlyPrice: 4.99,
    annualPrice: 49.90,
    monthlyPriceId: STRIPE_PRICES.PREMIUM_MONTHLY,
    annualPriceId: STRIPE_PRICES.PREMIUM_ANNUAL,
    annualSavings: 9.98,
    features: [
      "100 images per month",
      "High definition imaging",
      "No watermarks",
      "No ads",
      "Unlimited Dream Coach",
      "3 free face insertions/day",
      "Mood tracking dashboard",
      "Faster processing",
    ],
    limits: {
      imagesPerMonth: 100,
      hasWatermark: false,
      freeVideosPerMonth: 0,
      freeFaceInsertionsPerDay: 3,
      coachAnalysesPerMonth: 999999,
      hasAds: false,
      hasDashboard: true,
      priorityProcessing: true,
      hdImaging: true,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_PREMIUM,
    videoPrice: 2.49,
    facePriceId: null,
    facePrice: 0,
  },
  ultra: {
    name: "Ultra",
    monthlyPrice: 9.99,
    annualPrice: 99.90,
    monthlyPriceId: STRIPE_PRICES.ULTRA_MONTHLY,
    annualPriceId: STRIPE_PRICES.ULTRA_ANNUAL,
    annualSavings: 19.98,
    features: [
      "Unlimited images",
      "High definition imaging",
      "Unlimited Dream Coach",
      "Unlimited face insertions",
      "2 free cinematic videos/month",
      "Weekly Dreamflix movie trailer",
      "Premium video quality",
      "Full dream analytics",
      "Early access to features",
      "Lucid dream continuation",
    ],
    limits: {
      imagesPerMonth: 999999,
      hasWatermark: false,
      freeVideosPerMonth: 2,
      freeFaceInsertionsPerDay: 999999,
      coachAnalysesPerMonth: 999999,
      hasAds: false,
      hasDashboard: true,
      priorityProcessing: true,
      hdImaging: true,
      premiumVideoQuality: true,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_ULTRA,
    videoPrice: 1.99,
    facePriceId: null,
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
    tier: "free",
  },
  dreamCoachAnalysis: {
    name: "Dream Coach Analysis",
    description: "AI-powered dream analysis with personalized insights",
    price: 0.99,
    priceId: STRIPE_PRICES.DREAM_COACH_ANALYSIS,
    tier: "free",
  },
};

// Image pack configurations
export const IMAGE_PACKS = {
  single: {
    name: "Single Image",
    description: "1 additional dream image",
    images: 1,
    price: 0.24,
    priceId: STRIPE_PRICES.IMAGE_SINGLE,
    iapProductId: "com.dreamarai.image.single",
  },
  impulse: {
    name: "Impulse Pack",
    description: "10 dream images",
    images: 10,
    price: 0.99,
    priceId: STRIPE_PRICES.IMAGE_PACK_10,
    iapProductId: "com.dreamarai.image.pack.10",
    popular: true,
  },
  value: {
    name: "Value Pack",
    description: "25 dream images",
    images: 25,
    price: 1.99,
    priceId: STRIPE_PRICES.IMAGE_PACK_25,
    iapProductId: "com.dreamarai.image.pack.25",
  },
  power: {
    name: "Power Pack",
    description: "60 dream images",
    images: 60,
    price: 3.99,
    priceId: STRIPE_PRICES.IMAGE_PACK_60,
    iapProductId: "com.dreamarai.image.pack.60",
    bestValue: true,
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
  return tier === 'ultra';
}
