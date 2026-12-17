import {
  isThemeMode,
  THEME_ATTRIBUTE,
  THEME_CHANNEL,
  THEME_COOKIE,
  THEME_COOKIE_MAX_AGE_SECONDS,
  THEME_PREFERENCE_ATTRIBUTE,
  THEME_STORAGE_KEY,
  type TThemeMode,
} from '@fitpack/theme';

export type TResolvedTheme = 'light' | 'dark';

const COOKIE_PATTERN = new RegExp(`(?:^|;\\s*)${THEME_COOKIE}=(light|dark|system)(?:;|$)`);

/** The stored preference (cookie). Missing or malformed means `system`. Never throws. */
export const readStoredMode = (): TThemeMode => {
  try {
    const match = COOKIE_PATTERN.exec(document.cookie);
    return match && isThemeMode(match[1]) ? match[1] : 'system';
  } catch {
    return 'system';
  }
};

/** Puts a preference on `<html>`; colors follow through CSS variables. */
export const applyModeAttributes = (mode: TThemeMode) => {
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute(THEME_ATTRIBUTE);
  else root.setAttribute(THEME_ATTRIBUTE, mode);
  root.setAttribute(THEME_PREFERENCE_ATTRIBUTE, mode);
};

/** First-party, host-only preference cookie (strictly necessary: chosen by the visitor). */
export const writeStoredMode = (mode: TThemeMode) => {
  try {
    const secure = window.location.protocol === 'https:' ? ';secure' : '';
    document.cookie = `${THEME_COOKIE}=${mode};path=/;max-age=${THEME_COOKIE_MAX_AGE_SECONDS};samesite=lax${secure}`;
    // The old localStorage copy must not compete with the cookie.
    window.localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // Still applies for this page view.
  }
};

export const systemPrefersDark = (): boolean => {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
};

export const resolveMode = (mode: TThemeMode, prefersDark: boolean): TResolvedTheme =>
  mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;

type TListener = () => void;

/**
 * One store per page: the preference, the OS appearance, and other tabs of the same origin
 * (BroadcastChannel, plus a re-read when the tab becomes visible). Different origins (website,
 * app, admin) keep separate cookies and never sync.
 */
export const createThemeStore = () => {
  const listeners = new Set<TListener>();
  let mode: TThemeMode | null = null;
  let prefersDark: boolean | null = null;
  let channel: BroadcastChannel | null = null;
  let detach: (() => void) | null = null;

  const emit = () => listeners.forEach((listener) => listener());

  const adopt = (next: TThemeMode) => {
    if (next === mode) return;
    mode = next;
    applyModeAttributes(next);
    emit();
  };

  const attach = () => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMedia = () => {
      prefersDark = media?.matches ?? false;
      emit();
    };
    media?.addEventListener?.('change', onMedia);
    const onVisible = () => {
      if (document.visibilityState === 'visible') adopt(readStoredMode());
    };
    document.addEventListener('visibilitychange', onVisible);
    try {
      channel =
        typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(THEME_CHANNEL);
      if (channel) {
        channel.onmessage = (event: MessageEvent<unknown>) => {
          if (isThemeMode(event.data)) adopt(event.data);
        };
      }
    } catch {
      channel = null;
    }
    return () => {
      media?.removeEventListener?.('change', onMedia);
      document.removeEventListener('visibilitychange', onVisible);
      channel?.close();
      channel = null;
    };
  };

  return {
    subscribe: (listener: TListener) => {
      listeners.add(listener);
      if (listeners.size === 1) detach = attach();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          detach?.();
          detach = null;
        }
      };
    },
    getMode: (): TThemeMode => (mode ??= readStoredMode()),
    getResolved: (): TResolvedTheme =>
      resolveMode((mode ??= readStoredMode()), (prefersDark ??= systemPrefersDark())),
    setMode: (next: TThemeMode) => {
      writeStoredMode(next);
      adopt(next);
      try {
        channel?.postMessage(next);
      } catch {
        // Other tabs catch up when they become visible.
      }
    },
  };
};
