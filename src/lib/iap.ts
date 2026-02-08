// Product IDs should match what you create in App Store Connect and Google Play Console
export const IAP_PRODUCTS = {
  // Monthly Subscriptions
  premiumMonthly: {
    ios: 'com.dreamarai.premium.monthly',
    android: 'com.dreamarai.premium.monthly',
  },
  ultraMonthly: {
    ios: 'com.dreamarai.ultra.monthly',
    android: 'com.dreamarai.ultra.monthly',
  },
  // Annual Subscriptions
  premiumAnnual: {
    ios: 'com.dreamarai.premium.annual',
    android: 'com.dreamarai.premium.annual',
  },
  ultraAnnual: {
    ios: 'com.dreamarai.ultra.annual',
    android: 'com.dreamarai.ultra.annual',
  },
  // Consumable products - All cinematic videos (Replicate)
  // Prices must match App Store Connect / Google Play Console:
  videoFree: {
    ios: 'com.dreamarai.video.cinematic.free', // £2.49
    android: 'com.dreamarai.video.cinematic.free',
  },
  videoPremium: {
    ios: 'com.dreamarai.video.cinematic.premium', // £1.99
    android: 'com.dreamarai.video.cinematic.premium',
  },
  videoUltra: {
    ios: 'com.dreamarai.video.cinematic.ultra', // £0.99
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

// Dynamic import to avoid build errors on web (native-only plugin)
async function getPurchases() {
  const { Purchases, LOG_LEVEL } = await import('@revenuecat/purchases-capacitor');
  return { Purchases, LOG_LEVEL };
}

export async function initializeIAP(revenueCatApiKey: string) {
  try {
    const { Purchases, LOG_LEVEL } = await getPurchases();
    await Purchases.setLogLevel({ level: LOG_LEVEL.DEBUG });
    await Purchases.configure({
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
    const { Purchases } = await getPurchases();
    const offerings = await Purchases.getOfferings();
    return offerings;
  } catch (error) {
    console.error('Failed to get offerings:', error);
    throw error;
  }
}

export async function purchaseProduct(productIdentifier: string) {
  try {
    const { Purchases } = await getPurchases();
    // Get the offerings first to find the package
    const offerings = await Purchases.getOfferings();
    const currentOffering = offerings?.current;
    
    if (!currentOffering) {
      throw new Error('No current offering available');
    }

    // Find the package with the matching identifier
    const pkg = currentOffering.availablePackages.find(
      (p) => p.product.identifier === productIdentifier
    );

    if (!pkg) {
      throw new Error(`Package not found for product: ${productIdentifier}`);
    }

    const result = await Purchases.purchasePackage({ aPackage: pkg });
    return result;
  } catch (error) {
    console.error('Purchase failed:', error);
    throw error;
  }
}

export async function restorePurchases() {
  try {
    const { Purchases } = await getPurchases();
    const result = await Purchases.restorePurchases();
    return result;
  } catch (error) {
    console.error('Restore failed:', error);
    throw error;
  }
}

export async function getCustomerInfo() {
  try {
    const { Purchases } = await getPurchases();
    const { customerInfo } = await Purchases.getCustomerInfo();
    return customerInfo;
  } catch (error) {
    console.error('Failed to get customer info:', error);
    throw error;
  }
}

export async function loginRevenueCat(userId: string) {
  try {
    const { Purchases } = await getPurchases();
    const result = await Purchases.logIn({ appUserID: userId });
    console.log('RevenueCat user logged in:', userId);
    return result;
  } catch (error) {
    console.error('Failed to log in RevenueCat user:', error);
    throw error;
  }
}

export async function logoutRevenueCat() {
  try {
    const { Purchases } = await getPurchases();
    await Purchases.logOut();
    console.log('RevenueCat user logged out');
  } catch (error) {
    console.error('Failed to log out RevenueCat user:', error);
    throw error;
  }
}
