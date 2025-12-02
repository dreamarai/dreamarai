// Stripe Price IDs - All prices in GBP
export const STRIPE_PRICES = {
  // Subscriptions
  PREMIUM_MONTHLY: "price_1SZUJCApqtTDRZX8WskTRfX8", // £4.99/month
  ULTRA_MONTHLY: "price_1SZUKAApqtTDRZX80YAraO0n", // £8.99/month

  // Bolt-ons (one-time purchases)
  ADDITIONAL_DREAM: "price_1Sa3Q2ApqtTDRZX8poXxshNf", // £0.24 - extra dream generation
  WATERMARK_REMOVAL: "price_1SZUKTApqtTDRZX8dTdnP52W", // £0.49
  FACE_INSERTION: "price_1Sa1riApqtTDRZX8IARUDpoO", // £0.99
  VIDEO_FREE_PREMIUM: "price_1Sa1s4ApqtTDRZX8cgrREyc1", // £2.99 (for free/premium tier)
  VIDEO_ULTRA: "price_1Sa1sVApqtTDRZX8xbMARbxZ", // £1.99 (for ultra tier)
};

// Subscription tiers configuration
export const SUBSCRIPTION_TIERS = {
  free: {
    name: "Free",
    price: 0,
    priceId: null,
    features: [
      "3 dreams per week",
      "Watermarked images",
      "AI-generated images",
    ],
    limits: {
      dreamsPerWeek: 3,
      hasWatermark: true,
      freeVideoGeneration: 0,
      freeFaceInsertion: false,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_FREE_PREMIUM,
    videoPrice: 2.99,
  },
  premium: {
    name: "Premium",
    price: 4.99,
    priceId: STRIPE_PRICES.PREMIUM_MONTHLY,
    features: [
      "30 dreams per month",
      "No watermarks",
      "Free face insertion",
      "Faster generation",
      "Videos at £2.99",
    ],
    limits: {
      dreamsPerMonth: 30,
      hasWatermark: false,
      freeVideoGeneration: 0,
      freeFaceInsertion: true,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_FREE_PREMIUM,
    videoPrice: 2.99,
  },
  ultra: {
    name: "Ultra",
    price: 8.99,
    priceId: STRIPE_PRICES.ULTRA_MONTHLY,
    features: [
      "Unlimited dreams",
      "3 free videos/month",
      "No watermarks",
      "Free face insertion",
      "Speed priority",
    ],
    limits: {
      dreamsPerMonth: 999999,
      hasWatermark: false,
      freeVideoGeneration: 3,
      freeFaceInsertion: true,
    },
    videoPriceId: STRIPE_PRICES.VIDEO_ULTRA,
    videoPrice: 1.99,
  },
};

// Bolt-on configurations
export const BOLT_ONS = {
  additionalDream: {
    name: "Extra Dream",
    description: "Generate an additional dream image",
    price: 0.24,
    priceId: STRIPE_PRICES.ADDITIONAL_DREAM,
  },
  watermarkRemoval: {
    name: "Remove Watermark",
    description: "Remove watermark from this dream image",
    price: 0.49,
    priceId: STRIPE_PRICES.WATERMARK_REMOVAL,
  },
  faceInsertion: {
    name: "Add Your Face",
    description: "Insert your face into this dream image",
    price: 0.99,
    priceId: STRIPE_PRICES.FACE_INSERTION,
  },
  videoFreePremium: {
    name: "Generate Video",
    description: "Create a video from your dream",
    price: 2.99,
    priceId: STRIPE_PRICES.VIDEO_FREE_PREMIUM,
  },
  videoUltra: {
    name: "Generate Video",
    description: "Create a video from your dream",
    price: 1.99,
    priceId: STRIPE_PRICES.VIDEO_ULTRA,
  },
};
