import { AVATAR_PX, SAvatar, SInitials } from './styles';
import type { TAvatarProps } from './types';

const initialsOf = (name: string) =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

/** Initials avatar; decorative (the name is shown next to it). */
export const Avatar = ({ name, size = 'md' }: TAvatarProps) => (
  <SAvatar
    $px={AVATAR_PX[size]}
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
  >
    <SInitials $px={AVATAR_PX[size]}>{initialsOf(name)}</SInitials>
  </SAvatar>
);
