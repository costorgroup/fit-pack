import AsyncStorage from '@react-native-async-storage/async-storage';
import { isThemeMode, THEME_STORAGE_KEY } from '@fitpack/theme';
import type { TThemePreferenceStorage } from '@fitpack/ui-native';

/** Non-sensitive preference only; AsyncStorage is never used for credentials. */
export const themeStorage: TThemePreferenceStorage = {
  load: async () => {
    const value = await AsyncStorage.getItem(THEME_STORAGE_KEY);
    return isThemeMode(value) ? value : null;
  },
  save: (mode) => AsyncStorage.setItem(THEME_STORAGE_KEY, mode),
};
