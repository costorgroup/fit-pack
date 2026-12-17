import type { TThemeMode } from '@fitpack/theme';
import type { ReactNode } from 'react';

export type TThemeModeContextValue = {
  /** The visitor's preference (what they chose). */
  mode: TThemeMode;
  /** What is shown now: `system` resolved through the OS appearance. */
  resolvedMode: 'light' | 'dark';
  setMode: (mode: TThemeMode) => void;
};

export type TThemeModeProviderProps = {
  children: ReactNode;
};
