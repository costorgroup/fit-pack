'use client';

import { SButton, SSpinner } from './styles';
import type { TButtonProps } from './types';

export const Button = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  loadingLabel,
  fullWidth = false,
  disabled,
  children,
  startIcon,
  endIcon,
  type = 'button',
  ...props
}: TButtonProps) => (
  <SButton
    {...props}
    type={type}
    $variant={variant}
    $size={size}
    $fullWidth={fullWidth}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
  >
    {loading ? <SSpinner aria-hidden="true" /> : startIcon}
    {loading && loadingLabel ? loadingLabel : children}
    {!loading && endIcon}
  </SButton>
);

Button.displayName = 'Button';
