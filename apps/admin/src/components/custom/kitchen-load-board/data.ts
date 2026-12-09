import type { TProgressTone } from '@fitpack/ui-web';

/** Load state of one kitchen-day; the label always accompanies the color. */
export const loadState = (
  utilisation: number | null,
): { tone: TProgressTone; label: string | null } => {
  if (utilisation === null) return { tone: 'accent', label: null };
  if (utilisation >= 1) return { tone: 'danger', label: 'Popunjeno' };
  if (utilisation >= 0.9) return { tone: 'warning', label: 'Skoro puno' };
  return { tone: 'accent', label: null };
};

export const LOAD_DAYS = [7, 14, 28] as const;
