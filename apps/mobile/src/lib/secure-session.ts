import * as SecureStore from 'expo-secure-store';

/**
 * Tokens live only in OS-backed secure storage (Keychain / Android Keystore), never in
 * AsyncStorage. Token issuance and rotation arrive with authentication (Phase 1, ADR 003).
 */
const ACCESS_TOKEN_KEY = 'fp.session.access';
const REFRESH_TOKEN_KEY = 'fp.session.refresh';

export const secureSession = {
  getAccessToken: () => SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
  getRefreshToken: () => SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  save: async (tokens: { accessToken: string; refreshToken: string }) => {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken);
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
  },
  clear: async () => {
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  },
};
