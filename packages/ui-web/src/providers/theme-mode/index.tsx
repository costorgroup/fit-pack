'use client';

import { ThemeProvider } from '@emotion/react';
import { createWebTheme, type TThemeMode } from '@fitpack/theme';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { TThemeModeContextValue, TThemeModeProviderProps } from './types';
import { applyMode, readStoredMode } from './utils';

const webTheme = createWebTheme();

const ThemeModeContext = createContext<TThemeModeContextValue | null>(null);

/**
 * Provides the Emotion theme (CSS-variable based, identical for every mode) and the user's
 * light/dark/system preference. Colors switch through CSS variables, so changing the mode
 * never re-renders styled components or causes hydration mismatches.
 */
export const ThemeModeProvider = ({ children }: TThemeModeProviderProps) => {
  const [mode, setModeState] = useState<TThemeMode>('system');

  useEffect(() => {
    // Sync with the value the inline head script already applied before paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setModeState(readStoredMode());
  }, []);

  const setMode = useCallback((next: TThemeMode) => {
    applyMode(next);
    setModeState(next);
  }, []);

  const value = useMemo(() => ({ mode, setMode }), [mode, setMode]);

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
