import type { TResolvedThemeMode, TThemeMode } from '@fitpack/theme';
import type { ReactNode } from 'react';

/** Persists the non-sensitive theme preference (e.g. AsyncStorage). Never use for secrets. */
export type TThemePreferenceStorage = {
  load: () => Promise<TThemeMode | null>;
  save: (mode: TThemeMode) => Promise<void>;
};

export type TNativeThemeProviderProps = {
  children: ReactNode;
  /** Brand accent from `GET /v1/public/brand`; defaults to the bundled green. */
  accentHex?: string | null;
  storage?: TThemePreferenceStorage;
};

export type TNativeThemeContextValue = {
  mode: TThemeMode;
  resolvedMode: TResolvedThemeMode;
  setMode: (mode: TThemeMode) => void;
  /** False until the stored preference has been read (avoid flashing the wrong theme). */
  isReady: boolean;
};
