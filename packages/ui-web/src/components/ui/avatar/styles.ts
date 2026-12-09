import styled from '@emotion/styled';
import { AVATAR_PX } from './data';
import type { TAvatarSize } from './types';

export const SAvatar = styled.span<{ $size: TAvatarSize }>`
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: ${({ $size }) => AVATAR_PX[$size]}px;
  height: ${({ $size }) => AVATAR_PX[$size]}px;
  overflow: hidden;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.accent.soft};
  color: ${({ theme }) => theme.colors.accent.onSoft};
  font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  font-size: ${({ $size }) => Math.round(AVATAR_PX[$size] * 0.36)}px;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;
