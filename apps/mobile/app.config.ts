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

const config: ExpoConfig = {
  name,
  slug: 'fitpack',
  scheme: 'fitpack',
  version: '0.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: `${BASE_ID}${suffix}`,
    supportsTablet: false,
  },
  android: {
    package: `${BASE_ID}${suffix}`,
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
    ['expo-notifications', { color: '#8CDF25' }],
  ],
  experiments: { typedRoutes: true },
  extra: { variant, ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}) },
};

export default config;
