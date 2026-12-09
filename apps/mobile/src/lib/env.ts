/** Public build-time configuration. EXPO_PUBLIC_* values ship inside the app: no secrets. */
export const mobileEnv = {
  // Devices cannot reach the laptop's localhost; set EXPO_PUBLIC_API_URL to a LAN IP/tunnel.
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/v1',
} as const;
