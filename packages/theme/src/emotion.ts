// Type-only import brings @emotion/react into the program so the augmentation resolves.
import type {} from '@emotion/react';
import type { TTheme } from './types';

// Types `theme` inside every Emotion `styled`/`css` call (web and native) across the repo.
declare module '@emotion/react' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface Theme extends TTheme {}
}

export {};
