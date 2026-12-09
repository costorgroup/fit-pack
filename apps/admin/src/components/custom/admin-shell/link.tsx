'use client';

import type { TDashboardLinkProps } from '@fitpack/ui-web';
import type { Route } from 'next';
import Link from 'next/link';

/** Next link for the shared dashboard shell (nav hrefs come from the typed `ADMIN_NAV`). */
export const ShellLink = ({ href, ...props }: TDashboardLinkProps) => (
  <Link href={href as Route} {...props} />
);
