'use client';

import { radiusForPadding, SCard } from './styles';
import type { TCardProps } from './types';

export const Card = ({
  as = 'div',
  padding = 'md',
  radius,
  elevated = false,
  muted = false,
  ...props
}: TCardProps) => (
  <SCard
    {...props}
    as={as}
    $padding={padding}
    $radius={radius ?? radiusForPadding[padding]}
    $elevated={elevated}
    $muted={muted}
  />
);

Card.displayName = 'Card';
