import type { Route } from 'next';

/**
 * Pages that stay usable while updated terms are not confirmed (ADR 037): support, billing
 * history and privacy rights (export, deletion). Their API routes are allowed by the server.
 */
export const RESTRICTED_ALLOWED_PATHS: readonly Route[] = [
  '/support',
  '/billing',
  '/profile/privacy',
];

export const RESTRICTED_LINKS: readonly { href: Route; label: string }[] = [
  { href: '/support', label: 'Podrška' },
  { href: '/billing', label: 'Računi i plaćanja' },
  { href: '/profile/privacy', label: 'Privatnost i brisanje naloga' },
];
