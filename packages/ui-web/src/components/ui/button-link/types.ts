import type { AnchorHTMLAttributes, ReactNode } from 'react';
import type { TButtonSize, TButtonVariant } from '../button/types';

/** A link (navigation) that looks like a button. Use `Button` for actions. */
export type TButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: TButtonVariant;
  size?: TButtonSize;
  fullWidth?: boolean;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
};
