import { ThemeProvider } from '@emotion/react';
import {
  createNativeTheme,
  DEFAULT_ACCENT_HEX,
  isHexColor,
  isThemeMode,
  type TThemeMode,
} from '@fitpack/theme';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import type { TNativeThemeContextValue, TNativeThemeProviderProps } from './types';

const NativeThemeContext = createContext<TNativeThemeContextValue | null>(null);

/** Resolves light/dark/system against the OS appearance and provides the Emotion theme. */
export const NativeThemeProvider = ({
  children,
  accentHex,
  storage,
}: TNativeThemeProviderProps) => {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<TThemeMode>('system');
  const [isReady, setIsReady] = useState(!storage);

  useEffect(() => {
    if (!storage) return;
    let active = true;
    storage
      .load()
      .then((stored) => {
        if (active && isThemeMode(stored)) setModeState(stored);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setIsReady(true);
      });
    return () => {
      active = false;
    };
  }, [storage]);

  const setMode = useCallback(
    (next: TThemeMode) => {
      setModeState(next);
      storage?.save(next).catch(() => undefined);
    },
    [storage],
  );

  const resolvedMode = mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const accent = accentHex && isHexColor(accentHex) ? accentHex : DEFAULT_ACCENT_HEX;
  const theme = useMemo(() => createNativeTheme(resolvedMode, accent), [resolvedMode, accent]);
  const value = useMemo(
    () => ({ mode, resolvedMode, setMode, isReady }),
    [mode, resolvedMode, setMode, isReady],
  );

  return (
    <NativeThemeContext.Provider value={value}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </NativeThemeContext.Provider>
  );
};

export const useNativeThemeMode = (): TNativeThemeContextValue => {
  const context = useContext(NativeThemeContext);
  if (!context) throw new Error('useNativeThemeMode must be used inside <NativeThemeProvider>.');
  return context;
};
