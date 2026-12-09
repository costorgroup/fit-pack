import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { TButtonSize, TButtonVariant } from '../button/types';

export type TIconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  /** Required accessible name (there is no visible text). */
  label: string;
  icon: ReactNode;
  variant?: TButtonVariant;
  size?: TButtonSize;
};
