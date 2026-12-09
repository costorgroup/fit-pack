import type { Route } from 'next';

/** Only same-app relative paths are accepted as post-login redirect targets. */
export const safeNext = (value: string | null | undefined, fallback: Route): Route =>
  value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')
    ? (value as Route)
    : fallback;
