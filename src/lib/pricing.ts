// Stripe Price IDs - All prices in GBP
export const STRIPE_PRICES = {
  // Subscriptions
  PREMIUM_MONTHLY: "price_1SZUJCApqtTDRZX8WskTRfX8", // £4.99/month
  ULTRA_MONTHLY: "price_1SZUKAApqtTDRZX80YAraO0n", // £8.99/month

  // Bolt-ons (one-time purchases)
  WATERMARK_REMOVAL: "price_1SZUKTApqtTDRZX8dTdnP52W", // £0.49
  FACE_INSERTION: "price_1Sa1riApqtTDRZX8IARUDpoO", // £0.99
  PIKA_VIDEO_FREE: "price_1Sa1s4ApqtTDRZX8cgrREyc1", // £2.49 (for free tier)
  PIKA_VIDEO_PREMIUM: "price_1Sa1sVApqtTDRZX8xbMARbxZ", // £1.99 (for premium tier)
  RUNWAY_VIDEO: "price_1Sa1tFApqtTDRZX87mTLRNLz", // £1.99 (for ultra tier additional)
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
      "Ideogram AI images",
    ],
    limits: {
      dreamsPerWeek: 3,
      hasWatermark: true,
      freeVideoGeneration: 0,
      freeFaceInsertion: false,
    },
    videoPriceId: STRIPE_PRICES.PIKA_VIDEO_FREE,
    videoPrice: 2.49,
  },
  premium: {
    name: "Premium",
    price: 4.99,
    priceId: STRIPE_PRICES.PREMIUM_MONTHLY,
    features: [
      "30 dreams per month",
      "No watermarks",
      "Faster generation",
      "Pika videos at £1.99",
    ],
    limits: {
      dreamsPerMonth: 30,
      hasWatermark: false,
      freeVideoGeneration: 0,
      freeFaceInsertion: false,
    },
    videoPriceId: STRIPE_PRICES.PIKA_VIDEO_PREMIUM,
    videoPrice: 1.99,
  },
  ultra: {
    name: "Ultra",
    price: 8.99,
    priceId: STRIPE_PRICES.ULTRA_MONTHLY,
    features: [
      "Unlimited dreams",
      "3 Runway Gen-3 videos/month",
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
    videoPriceId: STRIPE_PRICES.RUNWAY_VIDEO,
    videoPrice: 1.99,
  },
};

// Bolt-on configurations
export const BOLT_ONS = {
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
  pikaVideoFree: {
    name: "Generate Video",
    description: "Create a video from your dream using Pika AI",
    price: 2.49,
    priceId: STRIPE_PRICES.PIKA_VIDEO_FREE,
  },
  pikaVideoPremium: {
    name: "Generate Video",
    description: "Create a video from your dream using Pika AI",
    price: 1.99,
    priceId: STRIPE_PRICES.PIKA_VIDEO_PREMIUM,
  },
  runwayVideo: {
    name: "Generate Video",
    description: "Create a high-quality video using Runway Gen-3",
    price: 1.99,
    priceId: STRIPE_PRICES.RUNWAY_VIDEO,
  },
};
