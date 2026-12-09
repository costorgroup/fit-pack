import type { TThemeMode } from '@fitpack/theme';
import type { ReactNode } from 'react';

export type TThemeModeContextValue = {
  /** The user's preference. */
  mode: TThemeMode;
  setMode: (mode: TThemeMode) => void;
};

export type TThemeModeProviderProps = {
  children: ReactNode;
};
