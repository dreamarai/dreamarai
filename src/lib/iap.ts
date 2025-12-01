import { CapacitorPurchases } from '@capgo/capacitor-purchases';

// Product IDs should match what you create in App Store Connect and Google Play Console
export const IAP_PRODUCTS = {
  premium: {
    ios: 'com.dreamarai.premium.monthly',
    android: 'com.dreamarai.premium.monthly',
  },
  ultra: {
    ios: 'com.dreamarai.ultra.monthly',
    android: 'com.dreamarai.ultra.monthly',
  },
  watermarkRemoval: {
    ios: 'com.dreamarai.watermark.removal',
    android: 'com.dreamarai.watermark.removal',
  },
  videoGeneration: {
    ios: 'com.dreamarai.video.generation',
    android: 'com.dreamarai.video.generation',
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
