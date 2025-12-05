// Stripe Price IDs - All prices in GBP (for web payments)
export const STRIPE_PRICES = {
  // Subscriptions
  PREMIUM_MONTHLY: "price_1SZUJCApqtTDRZX8WskTRfX8", // £4.99/month
  ULTRA_MONTHLY: "price_1SZUKAApqtTDRZX80YAraO0n", // £8.99/month

  // Bolt-ons (one-time purchases)
  VIDEO_FREE: "price_1Sa1s4ApqtTDRZX8cgrREyc1", // £1.99 (for free tier)
  VIDEO_PREMIUM: "price_1Sa1sVApqtTDRZX8xbMARbxZ", // £1.49 (for premium tier)
  VIDEO_ULTRA: "price_1Sa1sVApqtTDRZX8xbMARbxZ", // £0.99 (for ultra tier) - update with correct price
  FACE_INSERTION: "price_1Sa1riApqtTDRZX8IARUDpoO", // £0.99 (pay-per-face for free tier)
};

// Subscription tiers configuration - Updated model
export const SUBSCRIPTION_TIERS = {
  free: {
    name: "Free",
    price: 0,
    priceId: null,
    features: [
      "50 images per month",
      "Watermarked images",
      "Access dream map",
      "5 free face insertions/month",
      "Ad-supported experience",
    ],
    limits: {
      imagesPerMonth: 50,
      hasWatermark: true,
      freeVideosPerMonth: 0,
      freeFaceInsertionsPerMonth: 5,
      hasAds: true,
      hasDashboard: false,
      priorityProcessing: false,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_FREE,
    videoPrice: 1.99,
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
      "10 free videos/month",
      "Mood tracking dashboard",
      "Faster processing",
    ],
    limits: {
      imagesPerMonth: 100,
      hasWatermark: false,
      freeVideosPerMonth: 10,
      freeFaceInsertionsPerDay: 3,
      hasAds: false,
      hasDashboard: true,
      priorityProcessing: true,
      hdImaging: true,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_PREMIUM,
    videoPrice: 1.49,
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
      "30 free videos/month",
      "Premium video quality",
      "Priority queue",
      "Full dream analytics",
      "Early access to features",
      "Lucid dream continuation",
    ],
    limits: {
      imagesPerMonth: 999999, // Unlimited (fair use)
      hasWatermark: false,
      freeVideosPerMonth: 30,
      freeFaceInsertionsPerDay: 999999, // Unlimited
      hasAds: false,
      hasDashboard: true,
      priorityProcessing: true,
      hdImaging: true,
      premiumVideoQuality: true,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_ULTRA,
    videoPrice: 0.99,
    facePriceId: null, // Free for ultra
    facePrice: 0,
  },
};

// Bolt-on configurations
export const BOLT_ONS = {
  videoFree: {
    name: "Generate Video",
    description: "Create a video from your dream",
    price: 1.99,
    priceId: STRIPE_PRICES.VIDEO_FREE,
    tier: "free",
  },
  videoPremium: {
    name: "Generate Video",
    description: "Create a video from your dream",
    price: 1.49,
    priceId: STRIPE_PRICES.VIDEO_PREMIUM,
    tier: "premium",
  },
  videoUltra: {
    name: "Generate Video",
    description: "Create a video from your dream",
    price: 0.99,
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
  return tierConfig ? { price: tierConfig.videoPrice, priceId: tierConfig.videoPriceId } : { price: 1.99, priceId: STRIPE_PRICES.VIDEO_FREE };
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
