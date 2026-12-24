'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { TStepProps } from './plan';

/** Answers given while the setup is open, so a screen left with "Nazad" is still filled in. */
export type TDrafts = {
  has: (key: string) => boolean;
  get: (key: string) => unknown;
  set: (key: string, value: unknown) => void;
  /** Forgets the answers of one step (`PROFILE.` …), when it is left without saving. */
  clear: (prefix: string) => void;
};

export const createDrafts = (): TDrafts => {
  const values = new Map<string, unknown>();
  return {
    has: (key) => values.has(key),
    get: (key) => values.get(key),
    set: (key, value) => void values.set(key, value),
    clear: (prefix) => {
      for (const key of [...values.keys()]) if (key.startsWith(prefix)) values.delete(key);
    },
  };
};

export const DraftsContext = createContext<TDrafts>(createDrafts());
export const useDrafts = () => useContext(DraftsContext);

/** `useState` whose value survives leaving the step; `key` is `STEP.field`. */
export const useDraft = <T>(key: string, initial: T | (() => T)) => {
  const drafts = useDrafts();
  const [first] = useState<T>(() =>
    drafts.has(key)
      ? (drafts.get(key) as T)
      : typeof initial === 'function'
        ? (initial as () => T)()
        : initial,
  );
  const [value, setValue] = useState<T>(first);
  useEffect(() => {
    // Untouched answers stay with the server, which may still be loading them.
    if (value !== first || drafts.has(key)) drafts.set(key, value);
  }, [drafts, key, value, first]);
  return [value, setValue] as const;
};

/**
 * Sub-screens inside one saved onboarding step (e.g. name → phone, both saved together).
 * `keys` may change as answers change (an allergen list appears only when needed).
 */
export const useScreens = <K extends string>(
  keys: readonly K[],
  { step, entry, onExit, onProgress }: Pick<TStepProps, 'step' | 'entry' | 'onExit' | 'onProgress'>,
) => {
  const [index, setIndex] = useState(() =>
    entry === 'end' ? keys.length - 1 : Math.max(0, keys.indexOf(entry as K)),
  );
  const safe = Math.max(0, Math.min(index, keys.length - 1));
  const list = keys.join('|');

  useEffect(() => {
    onProgress(step, safe, list.split('|'), setIndex);
  }, [step, safe, list, onProgress]);

  return {
    key: keys[safe]!,
    index: safe,
    count: keys.length,
    isLast: safe === keys.length - 1,
    next: () => setIndex(safe + 1),
    go: (key: K) => setIndex(Math.max(0, keys.indexOf(key))),
    back: safe > 0 ? () => setIndex(safe - 1) : onExit,
  };
};
