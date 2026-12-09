import styled from '@emotion/styled';
import Link from 'next/link';
import { HEADER_HEIGHT } from './data';

/** Transparent over the hero; frosted glass with a hairline once the page scrolls. */
export const SHeader = styled.header<{ $solid: boolean }>`
  position: sticky;
  top: 0;
  z-index: ${({ theme }) => theme.zIndex.header};
  transition:
    background-color ${({ theme }) => theme.motion.normal} ease,
    box-shadow ${({ theme }) => theme.motion.normal} ease,
    backdrop-filter ${({ theme }) => theme.motion.normal} ease;
  background: ${({ theme, $solid }) =>
    $solid
      ? `color-mix(in srgb, ${theme.colors.surface.primary} 72%, transparent)`
      : 'transparent'};
  box-shadow: ${({ theme, $solid }) =>
    $solid ? `0 1px 0 ${theme.colors.border.subtle}` : '0 1px 0 transparent'};
  backdrop-filter: ${({ $solid }) => ($solid ? 'saturate(1.8) blur(20px)' : 'none')};
`;

export const SInner = styled.div`
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[6]};
  max-width: 1200px;
  height: ${HEADER_HEIGHT}px;
  margin: 0 auto;
  padding: 0 ${({ theme }) => theme.spacing[4]};

  ${({ theme }) => theme.media.lg} {
    grid-template-columns: 1fr auto 1fr;
    padding: 0 ${({ theme }) => theme.spacing[6]};
  }
`;

export const SBrand = styled(Link)`
  display: inline-flex;
  justify-self: start;
  min-height: ${({ theme }) => theme.minTouchTarget}px;
  align-items: center;
  border-radius: ${({ theme }) => theme.radii.sm};
  color: inherit;
  text-decoration: none;
  transition: transform ${({ theme }) => theme.motion.fast} ${({ theme }) => theme.motion.easing};

  &:active {
    transform: scale(0.97);
  }
`;

export const SNav = styled.nav`
  display: none;
  ${({ theme }) => theme.media.lg} {
    display: block;
  }
`;

export const SNavList = styled.ul`
  display: flex;
  gap: 28px;
  list-style: none;
  padding: 0;
`;

/** Lime underline grows from the left on hover / marks the current page. */
export const SNavLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  min-height: ${({ theme }) => theme.minTouchTarget}px;
  padding: 0 2px;
  background: linear-gradient(
      ${({ theme }) => theme.colors.accent.strong},
      ${({ theme }) => theme.colors.accent.strong}
    )
    0 calc(100% - 8px) / 0 2px no-repeat;
  color: ${({ theme }) => theme.colors.text.primary};
  font-size: 15px;
  font-weight: ${({ theme }) => theme.typography.weights.medium};
  text-decoration: none;
  white-space: nowrap;
  transition: background-size 300ms ${({ theme }) => theme.motion.easing};

  &:hover,
  &[aria-current='page'] {
    background-size: 100% 2px;
  }
`;

export const SActions = styled.div`
  display: flex;
  align-items: center;
  justify-self: end;
  gap: ${({ theme }) => theme.spacing[2]};
`;

export const SDesktopOnly = styled.div`
  display: none;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  ${({ theme }) => theme.media.md} {
    display: flex;
  }
`;

export const SMenuButton = styled.button`
  display: inline-grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surface.primary};
  color: ${({ theme }) => theme.colors.text.primary};
  box-shadow: ${({ theme }) => theme.shadows.sm};
  cursor: pointer;

  svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
  ${({ theme }) => theme.media.lg} {
    display: none;
  }
`;

/** Phone/tablet menu panel: a floating parent card under the bar. */
export const SMobilePanel = styled.div`
  position: absolute;
  top: ${HEADER_HEIGHT - 4}px;
  left: ${({ theme }) => theme.spacing[3]};
  right: ${({ theme }) => theme.spacing[3]};
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.surface.elevated};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  box-shadow: ${({ theme }) => theme.shadows.lg};

  ${({ theme }) => theme.media.lg} {
    display: none;
  }
`;

export const SMobileList = styled.ul`
  display: flex;
  flex-direction: column;
  list-style: none;
  padding: 0;

  a {
    display: flex;
    align-items: center;
    min-height: 52px;
    padding: 0 ${({ theme }) => theme.spacing[3]};
    border-radius: ${({ theme }) => theme.radii.sm};
    color: ${({ theme }) => theme.colors.text.primary};
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: ${({ theme }) => theme.typography.sizes.lg};
    font-weight: 500;
    text-decoration: none;
  }
  a:hover,
  a[aria-current='page'] {
    background: ${({ theme }) => theme.colors.accent.soft};
    color: ${({ theme }) => theme.colors.accent.onSoft};
  }
`;

export const SMobileActions = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  grid-template-columns: 1fr 1fr;
`;
