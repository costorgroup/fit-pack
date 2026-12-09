import { isThemeMode, THEME_ATTRIBUTE, THEME_STORAGE_KEY, type TThemeMode } from '@fitpack/theme';

/** Reads the stored preference. Storage can be unavailable (privacy modes), so never throw. */
export const readStoredMode = (): TThemeMode => {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeMode(value) ? value : 'system';
  } catch {
    return 'system';
  }
};

/** Applies a preference to `<html>` and persists it. `system` removes the override. */
export const applyMode = (mode: TThemeMode) => {
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute(THEME_ATTRIBUTE);
  else root.setAttribute(THEME_ATTRIBUTE, mode);
  try {
    if (mode === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Preference still applies for this page view.
  }
};
