import type { ReactNode } from 'react';

export type TEmotionRegistryProps = {
  children: ReactNode;
  /** Emotion cache key; must be unique per app if several apps share a page. */
  cacheKey?: string;
};
