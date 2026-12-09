import type { ButtonHTMLAttributes, ReactNode } from 'react';

/**
 * - `primary`: the one main action (brand fill).
 * - `secondary`: tinted neutral; `outline`: bordered, for use on tinted/brand backgrounds.
 * - `ghost`: text-like; `danger` / `danger-soft`: destructive (soft for repeated row actions).
 */
export type TButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'danger-soft';
/** sm 40px (dense desktop UI only) · md 48px · lg 56px. */
export type TButtonSize = 'sm' | 'md' | 'lg';

export type TButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: TButtonVariant;
  size?: TButtonSize;
  loading?: boolean;
  /** Accessible text announced while loading. */
  loadingLabel?: string;
  fullWidth?: boolean;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
};
