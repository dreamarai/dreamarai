# Native In-App Purchase Setup Guide

This app uses **native in-app purchases** on iOS and Android, and **Stripe** for web subscriptions.

## Prerequisites

- Apple Developer Account ($99/year) for iOS
- Google Play Console Account ($25 one-time) for Android
- RevenueCat Account (free tier available)

---

## Step 1: Set Up RevenueCat

RevenueCat handles the complexity of both iOS and Android subscriptions.

1. **Create account**: Go to [RevenueCat](https://www.revenuecat.com/) and sign up
2. **Create a new app** in the RevenueCat dashboard
3. **Get API keys**:
   - Go to your project settings
   - Copy the **Public API Key**
   - You'll need this for Step 4

---

## Step 2: iOS Setup (App Store Connect)

### Create Subscriptions in App Store Connect

1. Go to [App Store Connect](https://appstoreconnect.apple.com/)
2. Navigate to **My Apps** → Select your app → **Subscriptions**
3. Create a **Subscription Group** (e.g., "Dream Subscriptions")

### Create Premium Subscription
- **Product ID**: `com.dreamarai.premium.monthly`
- **Duration**: 1 month
- **Price**: £4.99 (or your local equivalent)
- **Localization**: Add display name "Premium" and description

### Create Ultra Subscription
- **Product ID**: `com.dreamarai.ultra.monthly`
- **Duration**: 1 month
- **Price**: £8.99
- **Localization**: Add display name "Ultra" and description

### Create One-Time Purchase (Watermark Removal)
1. Navigate to **In-App Purchases** (not Subscriptions)
2. Create a **Consumable** or **Non-Consumable** purchase:
   - **Product ID**: `com.dreamarai.watermark.removal`
   - **Price**: £0.49
   - **Localization**: Add display name "Watermark Removal"

### Connect to RevenueCat
1. In App Store Connect, go to **Users and Access** → **Keys**
2. Create an **In-App Purchase Key**
3. Download the key file
4. In RevenueCat dashboard:
   - Go to Project Settings → Apps → iOS
   - Upload your In-App Purchase Key
   - Enter your **Bundle ID** (from Xcode)

---

## Step 3: Android Setup (Google Play Console)

### Create Subscriptions in Google Play Console

1. Go to [Google Play Console](https://play.google.com/console)
2. Select your app → **Monetize** → **Subscriptions**
3. Click **Create subscription**

### Create Premium Subscription
- **Product ID**: `com.dreamarai.premium.monthly`
- **Name**: Premium
- **Description**: 15 dream images per week, no watermark, face insertion
- **Billing period**: Monthly
- **Price**: £4.99

### Create Ultra Subscription
- **Product ID**: `com.dreamarai.ultra.monthly`
- **Name**: Ultra
- **Description**: Unlimited dreams, videos, 4K generation
- **Billing period**: Monthly
- **Price**: £8.99

### Create One-Time Purchase
1. Go to **Monetize** → **In-app products**
2. Create product:
   - **Product ID**: `com.dreamarai.watermark.removal`
   - **Name**: Watermark Removal
   - **Description**: Remove watermark from one dream image
   - **Price**: £0.49

### Connect to RevenueCat
1. In Google Play Console, go to **Setup** → **API access**
2. Link a Google Cloud project
3. Create a **Service Account**
4. Grant **View financial data** permission
5. Download the JSON key file
6. In RevenueCat dashboard:
   - Go to Project Settings → Apps → Android
   - Upload your Service Account JSON
   - Enter your **Package Name** (from Android Studio)

---

## Step 4: Configure Your App

### Add RevenueCat API Key

The app needs your RevenueCat Public API Key to work. You'll need to add this as a secret:

1. In your Lovable project, add the `REVENUECAT_PUBLIC_API_KEY` secret
2. Update `src/lib/iap.ts` to load it from environment variables

### Initialize IAP on App Start

Add this to your main App component or a provider:

```typescript
import { initializeIAP } from '@/lib/iap';
import { Capacitor } from '@capacitor/core';

useEffect(() => {
  if (Capacitor.isNativePlatform()) {
    initializeIAP(import.meta.env.VITE_REVENUECAT_PUBLIC_API_KEY);
  }
}, []);
```

---

## Step 5: Testing

### iOS Testing
1. Create a **Sandbox Tester** in App Store Connect (Users and Access → Sandbox Testers)
2. Build your app in Xcode
3. Sign out of your real Apple ID in Settings → App Store
4. Launch your app and try purchasing
5. Sign in with your sandbox tester account when prompted

### Android Testing
1. Add test accounts in Google Play Console (Setup → License Testing)
2. Build your app in Android Studio
3. Install on a device or emulator
4. Try purchasing - test accounts get instant approval without charges

---

## Step 6: Deploy to Production

### iOS
1. Submit your app for review in App Store Connect
2. Make sure your subscriptions are **approved** before submitting
3. Apple typically takes 1-3 days to review

### Android
1. Create a release in Google Play Console
2. Submit for review
3. Google typically takes 1-2 days to review

---

## Product ID Reference

**iOS/Android use the same IDs (configured in code):**

| Subscription | Product ID |
|-------------|------------|
| Premium | `com.dreamarai.premium.monthly` |
| Ultra | `com.dreamarai.ultra.monthly` |
| Watermark Removal | `com.dreamarai.watermark.removal` |

**Make sure these match exactly in:**
- App Store Connect
- Google Play Console
- `src/lib/iap.ts` (IAP_PRODUCTS constant)
- RevenueCat dashboard (will auto-sync from stores)

---

## Troubleshooting

### "Product not found"
- Ensure products are approved in App Store Connect / Google Play Console
- Wait 2-4 hours after creating products for them to propagate
- Check RevenueCat dashboard to confirm products are synced

### "Invalid API key"
- Double-check your RevenueCat Public API Key
- Ensure you're using the public key, not the secret key
- Verify the key is correctly set in your environment variables

### iOS purchases not working
- Confirm you're signed in with a sandbox tester account
- Check that your app's Bundle ID matches what's in App Store Connect
- Ensure In-App Purchase capability is enabled in Xcode

### Android purchases not working
- Verify your Service Account has the correct permissions
- Check that your Package Name matches Google Play Console
- Ensure you're using a test account or the app is in testing track

---

## Support

- RevenueCat Documentation: https://docs.revenuecat.com/
- Apple IAP Guide: https://developer.apple.com/in-app-purchase/
- Google Play Billing: https://developer.android.com/google/play/billing
