import { CapacitorConfig } from '@capacitor/core';

const config: CapacitorConfig = {
  appId: 'com.dreamarai.app',
  appName: 'dreamarAI',
  webDir: 'dist',
  // Using local build - comment out server block for live reload
  // server: {
  //   url: 'https://3ac6f989-2e40-4e6d-8cc2-1dba0eed00f9.lovableproject.com?forceHideBadge=true',
  //   cleartext: true,
  //   allowNavigation: ['*.lovableproject.com', '*.lovable.app'],
  // },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#0f0a1f',
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: false,
    },
  },
};

export default config;
