import { THEME_STORAGE_KEY, themeInitScript } from '@fitpack/theme';
import { describe, expect, it } from 'vitest';
import { createThemeStore } from './utils';

const runInitScript = () => new Function(themeInitScript)();

describe('theme init script (before first paint)', () => {
  it('applies the cookie and marks the preference', () => {
    document.cookie = 'fp-theme=dark; path=/';
    runInitScript();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme-preference')).toBe('dark');
  });

  it('defaults to system and leaves colors to the OS', () => {
    runInitScript();
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(document.documentElement.getAttribute('data-theme-preference')).toBe('system');
  });

  it('moves an old localStorage choice into the cookie once', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    runInitScript();
    expect(document.cookie).toContain('fp-theme=light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('ignores a malformed cookie', () => {
    document.cookie = 'fp-theme=purple; path=/';
    runInitScript();
    expect(document.documentElement.getAttribute('data-theme-preference')).toBe('system');
  });
});

describe('theme store', () => {
  it('keeps the preference separate from what is shown', () => {
    const store = createThemeStore();
    expect(store.getMode()).toBe('system');
    expect(['light', 'dark']).toContain(store.getResolved());
    store.setMode('dark');
    expect(store.getMode()).toBe('dark');
    expect(store.getResolved()).toBe('dark');
  });

  it('tells other tabs of the same origin', async () => {
    const a = createThemeStore();
    const b = createThemeStore();
    let notified = 0;
    const stopA = a.subscribe(() => undefined);
    const stopB = b.subscribe(() => notified++);
    a.setMode('light');
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(b.getMode()).toBe('light');
    expect(notified).toBeGreaterThan(0);
    stopA();
    stopB();
  });
});
