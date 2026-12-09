'use client';

import type { ReactNode } from 'react';
import { EmotionRegistry } from '../emotion-registry';
import { GlobalStyles } from '../global-styles';
import { ThemeModeProvider } from '../theme-mode';

/** One client boundary for all Next.js apps: Emotion SSR registry, theme and reset. */
export const WebProviders = ({ children }: { children: ReactNode }) => (
  <EmotionRegistry>
    <ThemeModeProvider>
      <GlobalStyles />
      {children}
    </ThemeModeProvider>
  </EmotionRegistry>
);
