import { SCard } from './styles';
import type { TCardProps } from './types';

export const Card = ({ elevated = false, muted = false, radius = 'lg', ...props }: TCardProps) => (
  <SCard {...props} $elevated={elevated} $muted={muted} $radius={radius} />
);

Card.displayName = 'Card';
