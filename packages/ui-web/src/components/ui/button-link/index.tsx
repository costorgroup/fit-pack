'use client';

import { SButtonLink } from './styles';
import type { TButtonLinkProps } from './types';

export const ButtonLink = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  startIcon,
  endIcon,
  children,
  ...props
}: TButtonLinkProps) => (
  <SButtonLink {...props} $variant={variant} $size={size} $fullWidth={fullWidth}>
    {startIcon}
    {children}
    {endIcon}
  </SButtonLink>
);

ButtonLink.displayName = 'ButtonLink';
