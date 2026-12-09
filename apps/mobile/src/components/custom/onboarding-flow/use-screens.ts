import { useEffect, useState } from 'react';
import type { TStepProps } from './types';

/** Sub-screens inside one saved onboarding step (same model as the web app). */
export const useScreens = <K extends string>(
  keys: readonly K[],
  { entry, onExit, onProgress }: Pick<TStepProps, 'entry' | 'onExit' | 'onProgress'>,
) => {
  const [index, setIndex] = useState(() => (entry === 'end' ? keys.length - 1 : 0));
  const safe = Math.max(0, Math.min(index, keys.length - 1));
  useEffect(() => {
    onProgress(safe, keys.length);
  }, [safe, keys.length, onProgress]);
  return {
    key: keys[safe]!,
    index: safe,
    count: keys.length,
    isLast: safe === keys.length - 1,
    next: () => setIndex(safe + 1),
    back: safe > 0 ? () => setIndex(safe - 1) : onExit,
  };
};
