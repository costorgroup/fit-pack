'use client';

import { SIconButton } from './styles';
import type { TIconButtonProps } from './types';

/** Round icon-only button; `label` becomes the accessible name and tooltip. */
export const IconButton = ({
  label,
  icon,
  variant = 'secondary',
  size = 'md',
  type = 'button',
  ...props
}: TIconButtonProps) => (
  <SIconButton
    {...props}
    type={type}
    aria-label={label}
    title={label}
    $variant={variant}
    $size={size}
  >
    {icon}
  </SIconButton>
);

IconButton.displayName = 'IconButton';
