import { CapacitorConfig } from '@capacitor/core';

const config: CapacitorConfig = {
  appId: 'com.dreamarai.app',
  appName: 'Dreamarai',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#0f0a1f',
      showSpinner: false,
    },
  },
};

export default config;
