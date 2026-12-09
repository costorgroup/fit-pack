import type { ReactNode } from 'react';

export type TProgressTone = 'accent' | 'highlight' | 'info' | 'warning' | 'danger';

export type TProgressBarProps = {
  label: string;
  value: number;
  max: number;
  /** Visible value text, e.g. "32 / 40 g". Defaults to a percentage. */
  valueText?: ReactNode;
  tone?: TProgressTone;
  /** Hide the label row (the accessible name stays). */
  compact?: boolean;
};
