'use client';

import { initialsOf } from './data';
import { SAvatar } from './styles';
import type { TAvatarProps } from './types';

export const Avatar = ({ name, imageUrl, size = 'md', decorative = true }: TAvatarProps) => (
  <SAvatar
    $size={size}
    role={decorative ? undefined : 'img'}
    aria-hidden={decorative ? true : undefined}
    aria-label={decorative ? undefined : name}
  >
    {imageUrl ? <img src={imageUrl} alt="" /> : initialsOf(name)}
  </SAvatar>
);
