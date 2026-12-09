/** Pure parsing and formatting helpers (no API imports, so unit tests can load them). */

/** Typed date of birth "17.05.1994" → "1994-05-17" ('' while incomplete). */
export const birthToIso = (v: string) => {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(v.trim().replace(/\.$/, ''));
  return m ? `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}` : '';
};
export const birthFromIso = (v: string | null | undefined) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? '');
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
};

export const kg = (v: string | number) =>
  `${Number(v).toLocaleString('sr-RS', { maximumFractionDigits: 1 })} kg`;
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('sr-Latn-RS', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** Development payment intent id from a provider redirect URL (RN's URL lacks searchParams). */
export const intentFrom = (url: string): string | null =>
  /[?&]intent=([^&#]+)/.exec(url)?.[1] ?? null;

/** Household group payment id from a development redirect URL (`?group=`). */
export const groupFrom = (url: string): string | null =>
  /[?&]group=([^&#]+)/.exec(url)?.[1] ?? null;
