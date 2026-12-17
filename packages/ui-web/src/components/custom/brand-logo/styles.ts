import styled from '@emotion/styled';
import { LOGO_SIZES } from './data';
import type { TBrandLogoSize } from './types';

/** `color` drives the logo's ink lines (deep green on light surfaces, mint in dark mode). */
export const SLogo = styled.span<{ $size: TBrandLogoSize }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ $size }) => LOGO_SIZES[$size].gap}px;
  color: ${({ theme }) => theme.colors.logo.ink};
  line-height: 1;
  white-space: nowrap;

  svg {
    display: block;
    flex-shrink: 0;
  }
`;

export const SOutline = styled.path`
  fill: ${({ theme }) => theme.colors.logo.outline};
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

export const SName = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;
