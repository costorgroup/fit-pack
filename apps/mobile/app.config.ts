import type { ExpoConfig } from 'expo/config';

/** Separate bundle identifiers per environment so builds can coexist on one device. */
const VARIANTS = {
  development: { suffix: '.dev', name: 'FitPack Dev' },
  staging: { suffix: '.staging', name: 'FitPack Staging' },
  production: { suffix: '', name: 'FitPack' },
} as const;

type TVariant = keyof typeof VARIANTS;
const variant: TVariant =
  (process.env.APP_VARIANT as TVariant | undefined) && process.env.APP_VARIANT! in VARIANTS
    ? (process.env.APP_VARIANT as TVariant)
    : 'development';
const { suffix, name } = VARIANTS[variant];
// Replace with the registered reverse-DNS id before the first store build.
const BASE_ID = process.env.APP_BUNDLE_ID_BASE ?? 'rs.fitpack.app';
// Expo push tokens need an EAS project (ADR 021). Without one the app registers a labelled
// development token in dev builds, and the API's development push adapter records the messages.
const EAS_PROJECT_ID = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || undefined;
/** Brand deep green behind the icon and splash (ADR 036); the mark is mint + emerald. */
const BRAND_DEEP = '#004B3B';

const config: ExpoConfig = {
  name,
  slug: 'fitpack',
  scheme: 'fitpack',
  version: '0.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: `${BASE_ID}${suffix}`,
    supportsTablet: false,
  },
  android: {
    package: `${BASE_ID}${suffix}`,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      monochromeImage: './assets/adaptive-icon-monochrome.png',
      backgroundColor: BRAND_DEEP,
    },
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Lokacija se koristi samo da bismo postavili pin adrese za dostavu. Možete je uneti i ručno.',
      },
    ],
    ['expo-notifications', { icon: './assets/notification-icon.png', color: '#01A07E' }],
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: BRAND_DEEP,
        dark: { image: './assets/splash-icon.png', backgroundColor: BRAND_DEEP },
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: { variant, ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}) },
};

export default config;
