'use client';

import { ThemeProvider } from '@emotion/react';
import { createWebTheme, type TThemeMode } from '@fitpack/theme';
import { createContext, useContext, useMemo, useState, useSyncExternalStore } from 'react';
import type { TThemeModeContextValue, TThemeModeProviderProps } from './types';
import { createThemeStore } from './utils';

const webTheme = createWebTheme();

const ThemeModeContext = createContext<TThemeModeContextValue | null>(null);

const serverMode = (): TThemeMode => 'system';
const serverResolved = () => 'light' as const;

/**
 * Provides the Emotion theme (CSS-variable based, identical for every mode) and the visitor's
 * light/dark/system preference. The `<head>` script applies the stored preference before first
 * paint, so colors are right from the first frame; this provider only mirrors it in React
 * (server snapshot `system`, corrected right after hydration without a mismatch warning).
 * Icons that show the preference read it from CSS (`ThemeModeIcon`), so they never flash.
 */
export const ThemeModeProvider = ({ children }: TThemeModeProviderProps) => {
  const [store] = useState(createThemeStore);
  const mode = useSyncExternalStore(store.subscribe, store.getMode, serverMode);
  const resolvedMode = useSyncExternalStore(store.subscribe, store.getResolved, serverResolved);
  const value = useMemo(
    () => ({ mode, resolvedMode, setMode: store.setMode }),
    [mode, resolvedMode, store],
  );

  return (
    <ThemeModeContext.Provider value={value}>
      <ThemeProvider theme={webTheme}>{children}</ThemeProvider>
    </ThemeModeContext.Provider>
  );
};

export const useThemeMode = (): TThemeModeContextValue => {
  const context = useContext(ThemeModeContext);
  if (!context) throw new Error('useThemeMode must be used inside <ThemeModeProvider>.');
  return context;
};
