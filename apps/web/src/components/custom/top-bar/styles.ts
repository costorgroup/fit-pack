import styled from '@emotion/styled';
import { BRAND_COLORS } from '@fitpack/theme';

export const SBar = styled.div`
  position: relative;
  z-index: 1;
  background: ${BRAND_COLORS.deep};
  color: #ffffff;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.medium};
`;

export const SInner = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[4]};
  max-width: 1200px;
  min-height: 44px;
  margin: 0 auto;
  padding: 0 ${({ theme }) => theme.spacing[4]};
  a {
    color: inherit;
  }
  ${({ theme }) => theme.media.lg} {
    padding: 0 ${({ theme }) => theme.spacing[6]};
  }
`;

/** On a phone it gives its place to the number, where there is one. */
export const SMessage = styled.p<{ $yields: boolean }>`
  display: ${({ $yields }) => ($yields ? 'none' : 'block')};
  margin-right: auto;
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  ${({ theme }) => theme.media.md} {
    display: block;
    font-size: inherit;
  }
`;

export const SPhone = styled.a`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[1]};
  min-height: 44px;
  text-decoration: none;
  white-space: nowrap;
  &:hover {
    text-decoration: underline;
  }
`;

export const SLanguages = styled.nav`
  display: flex;
  margin-left: auto;
  a {
    display: inline-grid;
    place-items: center;
    min-width: 40px;
    min-height: 44px;
    text-decoration: none;
  }
  a > span {
    padding: 3px 10px;
    border-radius: ${({ theme }) => theme.radii.full};
  }
  a[aria-current] > span {
    background: #ffffff;
    color: ${BRAND_COLORS.deep};
    font-weight: ${({ theme }) => theme.typography.weights.bold};
  }
  ${({ theme }) => theme.media.md} {
    margin-left: 0;
  }
`;
