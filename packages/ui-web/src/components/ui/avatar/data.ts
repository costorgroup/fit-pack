import type { TAvatarSize } from './types';

export const AVATAR_PX: Record<TAvatarSize, number> = { sm: 32, md: 40, lg: 56 };

export const initialsOf = (name: string) =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
