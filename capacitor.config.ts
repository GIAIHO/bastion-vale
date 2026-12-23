/**
 * Capacitor configuration for future iOS / Android native store packaging.
 *
 * When ready for mobile builds:
 *   npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
 *   npx cap add android
 *   npx cap add ios
 *   npm run mobile:sync
 */
const config = {
  appId: 'com.giaiho.bastionvale',
  appName: 'Bastion Vale',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  ios: {
    contentInset: 'always',
    preferredContentMode: 'mobile',
  },
  android: {
    backgroundColor: '#1d241e',
  },
};

export default config;
