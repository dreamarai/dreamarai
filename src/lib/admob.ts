import { Capacitor } from '@capacitor/core';

// Test Ad IDs - REPLACE WITH PRODUCTION IDS BEFORE APP STORE RELEASE
const TEST_IDS = {
  ios: {
    banner: 'ca-app-pub-3940256099942544/2934735716',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
  },
  android: {
    banner: 'ca-app-pub-3940256099942544/6300978111',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
  },
};

// Set your production IDs here when ready
const PRODUCTION_IDS = {
  ios: {
    banner: '', // TODO: Replace with real iOS banner ad unit ID
    interstitial: '', // TODO: Replace with real iOS interstitial ad unit ID
    rewarded: '', // TODO: Replace with real iOS rewarded ad unit ID
  },
  android: {
    banner: '', // TODO: Replace with real Android banner ad unit ID
    interstitial: '', // TODO: Replace with real Android interstitial ad unit ID
    rewarded: '', // TODO: Replace with real Android rewarded ad unit ID
  },
};

const USE_TEST_ADS = true; // Set to false for production

export function getAdIds() {
  const platform = Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
  return USE_TEST_ADS ? TEST_IDS[platform] : PRODUCTION_IDS[platform];
}

export function isNativePlatform() {
  return Capacitor.isNativePlatform();
}

let admobInitialized = false;

export async function initializeAdMob() {
  if (!isNativePlatform() || admobInitialized) return;
  
  try {
    const { AdMob } = await import('@capacitor-community/admob');
    await AdMob.initialize({
      initializeForTesting: USE_TEST_ADS,
    });
    admobInitialized = true;
    console.log('[AdMob] Initialized successfully');
  } catch (error) {
    console.error('[AdMob] Init failed:', error);
  }
}

export async function showBannerAd(position: 'TOP' | 'BOTTOM' = 'BOTTOM') {
  if (!isNativePlatform()) return;
  
  try {
    const { AdMob, BannerAdSize, BannerAdPosition } = await import('@capacitor-community/admob');
    const adIds = getAdIds();
    
    await AdMob.showBanner({
      adId: adIds.banner,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: position === 'TOP' ? BannerAdPosition.TOP_CENTER : BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: USE_TEST_ADS,
    });
    console.log('[AdMob] Banner shown');
  } catch (error) {
    console.error('[AdMob] Banner error:', error);
  }
}

export async function hideBannerAd() {
  if (!isNativePlatform()) return;
  
  try {
    const { AdMob } = await import('@capacitor-community/admob');
    await AdMob.hideBanner();
  } catch (error) {
    console.error('[AdMob] Hide banner error:', error);
  }
}

export async function removeBannerAd() {
  if (!isNativePlatform()) return;
  
  try {
    const { AdMob } = await import('@capacitor-community/admob');
    await AdMob.removeBanner();
  } catch (error) {
    console.error('[AdMob] Remove banner error:', error);
  }
}

export async function showInterstitialAd(): Promise<boolean> {
  if (!isNativePlatform()) return false;
  
  try {
    const { AdMob } = await import('@capacitor-community/admob');
    const adIds = getAdIds();
    
    await AdMob.prepareInterstitial({
      adId: adIds.interstitial,
      isTesting: USE_TEST_ADS,
    });
    await AdMob.showInterstitial();
    console.log('[AdMob] Interstitial shown');
    return true;
  } catch (error) {
    console.error('[AdMob] Interstitial error:', error);
    return false;
  }
}

export async function showRewardedAd(): Promise<{ rewarded: boolean }> {
  if (!isNativePlatform()) return { rewarded: false };
  
  try {
    const { AdMob, RewardAdPluginEvents } = await import('@capacitor-community/admob');
    const adIds = getAdIds();
    
    return new Promise((resolve) => {
      let rewarded = false;
      
      const rewardListener = AdMob.addListener(
        RewardAdPluginEvents.Rewarded,
        () => {
          rewarded = true;
          console.log('[AdMob] User earned reward');
        }
      );
      
      const dismissListener = AdMob.addListener(
        RewardAdPluginEvents.Dismissed,
        () => {
          rewardListener.then(l => l.remove());
          dismissListener.then(l => l.remove());
          resolve({ rewarded });
        }
      );
      
      const failListener = AdMob.addListener(
        RewardAdPluginEvents.FailedToLoad,
        () => {
          rewardListener.then(l => l.remove());
          dismissListener.then(l => l.remove());
          failListener.then(l => l.remove());
          resolve({ rewarded: false });
        }
      );
      
      AdMob.prepareRewardVideoAd({
        adId: adIds.rewarded,
        isTesting: USE_TEST_ADS,
      }).then(() => {
        AdMob.showRewardVideoAd();
      }).catch((err) => {
        console.error('[AdMob] Reward ad load error:', err);
        rewardListener.then(l => l.remove());
        dismissListener.then(l => l.remove());
        failListener.then(l => l.remove());
        resolve({ rewarded: false });
      });
    });
  } catch (error) {
    console.error('[AdMob] Reward ad error:', error);
    return { rewarded: false };
  }
}
