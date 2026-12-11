'use client';

import type { ReactNode } from 'react';
import { SMain, SShell } from './styles';

/** Page frame: header, main content and footer, with the footer kept at the bottom. */
export const SiteShell = ({ children }: { children: ReactNode }) => <SShell>{children}</SShell>;

/** The page's main landmark; keeps the `id="main"` the website had before. */
export const SiteMain = ({ children }: { children: ReactNode }) => (
  <SMain id="main">{children}</SMain>
);
