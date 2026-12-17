import type { Href } from 'expo-router';

/** Screens a notification may open (the same paths the web app uses, ADR 033). */
const ROUTES = new Set([
  '/',
  '/calendar',
  '/deliveries',
  '/progress',
  '/household',
  '/support',
  '/notifications',
]);

const UUID = '([0-9a-f-]{36})';

/** The phone screen for an app path from a notification; null when there is none. */
export const appRoute = (href: string | null | undefined): Href | null => {
  if (!href) return null;
  const renew = new RegExp(`^/renew\\?subscription=${UUID}$`).exec(href);
  if (renew) return { pathname: '/renew', params: { subscription: renew[1]! } };
  const thread = new RegExp(`^/support/${UUID}$`).exec(href);
  if (thread) return { pathname: '/support/[id]', params: { id: thread[1]! } };
  if (href === '/profile/security')
    return { pathname: '/settings/[page]', params: { page: 'security' } };
  if (href === '/dashboard') return '/';
  return ROUTES.has(href) ? (href as Href) : null;
};
