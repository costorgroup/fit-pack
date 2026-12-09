import styled from '@emotion/styled';
import { LOGO_SIZES } from './data';
import type { TBrandLogoSize } from './types';

export const SLogo = styled.span<{ $size: TBrandLogoSize }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ $size }) => (LOGO_SIZES[$size].mark >= 40 ? 12 : 10)}px;
  color: ${({ theme }) => theme.colors.text.primary};
  font-size: ${({ $size }) => LOGO_SIZES[$size].text}px;
  font-weight: ${({ theme }) => theme.typography.weights.extrabold};
  letter-spacing: -0.03em;
  line-height: 1;
  white-space: nowrap;
`;

export const SMark = styled.span<{ $size: TBrandLogoSize }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: ${({ $size }) => LOGO_SIZES[$size].mark}px;
  height: ${({ $size }) => LOGO_SIZES[$size].mark}px;
  border-radius: ${({ $size }) => LOGO_SIZES[$size].radius}px;
  /* Logo tile in the exact brand color (logotypes are exempt from text contrast). */
  background: ${({ theme }) => theme.colors.accent.brand};
  color: #ffffff;
  box-shadow: 0 6px 14px -6px
    color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 80%, transparent);

  svg {
    width: 58%;
    height: 58%;
  }
`;

export const SSuffix = styled.span`
  padding: 4px 8px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surface.secondary};
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
  letter-spacing: 0.02em;
`;

/** Leaf vein drawn in the tile color so it reads as a cut-out on any accent. */
export const SVein = styled.path`
  fill: none;
  stroke: ${({ theme }) => theme.colors.accent.brand};
`;

export const SName = styled.span<{ $hidden: boolean }>`
  ${({ $hidden }) =>
    $hidden
      ? 'position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;'
      : ''}
`;
