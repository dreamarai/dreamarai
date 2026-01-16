import { CapacitorConfig } from '@capacitor/core';

const config: CapacitorConfig = {
  appId: 'com.dreamarai.app',
  appName: 'dreamarAI',
  webDir: 'dist',
  server: {
    url: 'https://3ac6f989-2e40-4e6d-8cc2-1dba0eed00f9.lovableproject.com?forceHideBadge=true',
    cleartext: true,
    allowNavigation: [
      '3ac6f989-2e40-4e6d-8cc2-1dba0eed00f9.lovableproject.com',
      '*.lovableproject.com',
      '*.lovable.app',
    ],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#0f0a1f',
      showSpinner: false,
    },
  },
};

export default config;
