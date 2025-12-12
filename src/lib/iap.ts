import { CapacitorPurchases } from '@capgo/capacitor-purchases';

// Product IDs should match what you create in App Store Connect and Google Play Console
export const IAP_PRODUCTS = {
  // Subscriptions
  premium: {
    ios: 'com.dreamarai.premium.monthly',
    android: 'com.dreamarai.premium.monthly',
  },
  ultra: {
    ios: 'com.dreamarai.ultra.monthly',
    android: 'com.dreamarai.ultra.monthly',
  },
  // Consumable products - All cinematic videos (Replicate)
  videoFree: {
    ios: 'com.dreamarai.video.cinematic.free', // £2.99
    android: 'com.dreamarai.video.cinematic.free',
  },
  videoPremium: {
    ios: 'com.dreamarai.video.cinematic.premium', // £2.49
    android: 'com.dreamarai.video.cinematic.premium',
  },
  videoUltra: {
    ios: 'com.dreamarai.video.cinematic.ultra', // £1.99
    android: 'com.dreamarai.video.cinematic.ultra',
  },
  faceInsertion: {
    ios: 'com.dreamarai.face.insertion', // £0.99 (free tier only)
    android: 'com.dreamarai.face.insertion',
  },
  // Image packs
  imageSingle: {
    ios: 'com.dreamarai.image.single',
    android: 'com.dreamarai.image.single',
  },
  imagePack10: {
    ios: 'com.dreamarai.image.pack.10',
    android: 'com.dreamarai.image.pack.10',
  },
  imagePack25: {
    ios: 'com.dreamarai.image.pack.25',
    android: 'com.dreamarai.image.pack.25',
  },
  imagePack60: {
    ios: 'com.dreamarai.image.pack.60',
    android: 'com.dreamarai.image.pack.60',
  },
};

export async function initializeIAP(revenueCatApiKey: string) {
  try {
    await CapacitorPurchases.setup({
      apiKey: revenueCatApiKey,
    });
    console.log('IAP initialized successfully');
  } catch (error) {
    console.error('Failed to initialize IAP:', error);
    throw error;
  }
}

export async function getOfferings() {
  try {
    const { offerings } = await CapacitorPurchases.getOfferings();
    return offerings;
  } catch (error) {
    console.error('Failed to get offerings:', error);
    throw error;
  }
}

export async function purchaseProduct(productIdentifier: string) {
  try {
    const result = await CapacitorPurchases.purchasePackage({ 
      identifier: productIdentifier,
      offeringIdentifier: 'default'
    });
    return result;
  } catch (error) {
    console.error('Purchase failed:', error);
    throw error;
  }
}

export async function restorePurchases() {
  try {
    const result = await CapacitorPurchases.restorePurchases();
    return result;
  } catch (error) {
    console.error('Restore failed:', error);
    throw error;
  }
}

export async function getCustomerInfo() {
  try {
    const { customerInfo } = await CapacitorPurchases.getCustomerInfo();
    return customerInfo;
  } catch (error) {
    console.error('Failed to get customer info:', error);
    throw error;
  }
}

export async function loginRevenueCat(userId: string) {
  try {
    const result = await CapacitorPurchases.logIn({ appUserID: userId });
    console.log('RevenueCat user logged in:', userId);
    return result;
  } catch (error) {
    console.error('Failed to log in RevenueCat user:', error);
    throw error;
  }
}

export async function logoutRevenueCat() {
  try {
    await CapacitorPurchases.logOut();
    console.log('RevenueCat user logged out');
  } catch (error) {
    console.error('Failed to log out RevenueCat user:', error);
    throw error;
  }
}
