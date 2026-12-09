import type { ReactNode } from 'react';
import type { PressableProps } from 'react-native';

/** Same variants as the web Button (see @fitpack/ui-web). */
export type TButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'danger-soft';
/** sm 40 · md 52 · lg 58 (native targets are a little taller than web). */
export type TButtonSize = 'sm' | 'md' | 'lg';

export type TButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: TButtonVariant;
  size?: TButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
};
