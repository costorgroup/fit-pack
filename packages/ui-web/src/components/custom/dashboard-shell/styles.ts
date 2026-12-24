import { css, type Theme } from '@emotion/react';
import styled from '@emotion/styled';
import { OVERLAY_EASING, PRESENCE_MS } from '../../../hooks/use-presence';
import { RAIL_WIDTH, SUBNAV_WIDTH, TAB_BAR_HEIGHT } from './data';

const desktop = (theme: Theme) => theme.media.lg;
const visuallyHidden =
  'position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;';

export const SSkipLink = styled.a`
  position: fixed;
  left: ${({ theme }) => theme.spacing[2]};
  top: -100px;
  z-index: ${({ theme }) => theme.zIndex.toast};
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surface.elevated};
  box-shadow: ${({ theme }) => theme.shadows.md};
  &:focus {
    top: ${({ theme }) => theme.spacing[2]};
  }
`;

export const SLayout = styled.div<{ $subnav: boolean }>`
  min-height: 100vh;

  ${({ theme }) => desktop(theme)} {
    padding-left: ${({ $subnav }) => ($subnav ? RAIL_WIDTH + SUBNAV_WIDTH : RAIL_WIDTH)}px;
  }
`;

/* ---------- Icon rail ---------- */

const railSurface = (theme: Theme) => css`
  background: ${theme.colors.surface.primary};
  border-right: 1px solid ${theme.colors.border.subtle};
`;

export const SRail = styled.aside`
  display: none;

  ${({ theme }) => desktop(theme)} {
    /* Fixed, not sticky: it also stays put when a Mac bounces past the edge of the page. */
    position: fixed;
    inset: 0 auto 0 0;
    z-index: ${({ theme }) => theme.zIndex.header};
    display: flex;
    flex-direction: column;
    align-items: center;
    width: ${RAIL_WIDTH}px;
    padding: ${({ theme }) => theme.spacing[5]} 0 ${({ theme }) => theme.spacing[4]};
    ${({ theme }) => railSurface(theme)}
  }
`;

export const SRailLogo = styled.div`
  display: flex;
  justify-content: center;
  margin-bottom: ${({ theme }) => theme.spacing[6]};

  a {
    display: inline-flex;
    border-radius: ${({ theme }) => theme.radii.sm};
    text-decoration: none;
  }
  a:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 3px;
  }
`;

export const SRailList = styled.ul`
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  width: 100%;
  min-height: 0;
  padding: 2px 0;
  list-style: none;
  overflow-y: auto;
  scrollbar-width: none;
`;

/** 48px circle; filled with the brand color on the active category. */
export const circle = (theme: Theme) => css`
  position: relative;
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: ${theme.colors.text.secondary};
  cursor: pointer;
  text-decoration: none;
  transition:
    background-color ${theme.motion.fast} ease,
    color ${theme.motion.fast} ease,
    transform ${theme.motion.fast} ${theme.motion.easing},
    box-shadow ${theme.motion.fast} ease;

  &:hover {
    background: ${theme.colors.surface.secondary};
    color: ${theme.colors.text.primary};
  }
  &:active {
    transform: scale(0.94);
  }
  &:focus-visible {
    outline: 3px solid ${theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
  &[aria-current='page'],
  &[data-active='true'] {
    background: ${theme.colors.accent.solid};
    color: ${theme.colors.accent.onSolid};
    box-shadow: 0 8px 18px -8px color-mix(in srgb, ${theme.colors.accent.brand} 90%, transparent);
  }
`;

export const SRailItem = styled.li`
  display: flex;
  justify-content: center;
  width: 100%;

  > a {
    ${({ theme }) => circle(theme)}
  }
`;

export const SCircleButton = styled.button`
  ${({ theme }) => circle(theme)}
`;

/** Unread count on the bell. */
export const SBellBadge = styled.span`
  position: absolute;
  top: -2px;
  right: -2px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #c2410c;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
  pointer-events: none;
`;

export const SBellWrap = styled.span`
  position: relative;
  display: inline-flex;

  a {
    display: inline-flex;
    border-radius: 50%;
  }
`;

export const SRailBottom = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding-top: ${({ theme }) => theme.spacing[3]};
  margin-top: ${({ theme }) => theme.spacing[3]};
  border-top: 1px solid ${({ theme }) => theme.colors.border.subtle};
  width: 52px;
`;

export const SAvatar = styled.span<{ $size?: number }>`
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: ${({ $size = 40 }) => $size}px;
  height: ${({ $size = 40 }) => $size}px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.accent.soft};
  color: ${({ theme }) => theme.colors.accent.onSoft};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  font-weight: ${({ theme }) => theme.typography.weights.extrabold};
  letter-spacing: 0.02em;
`;

export const SAvatarButton = styled.button`
  ${({ theme }) => circle(theme)}
  &:hover {
    background: transparent;
    box-shadow: 0 0 0 3px ${({ theme }) => theme.colors.border.subtle};
  }
  &[aria-expanded='true'] {
    box-shadow: 0 0 0 3px ${({ theme }) => theme.colors.accent.focusRing};
  }
`;

export const STooltip = styled.span`
  position: fixed;
  left: ${RAIL_WIDTH - 2}px;
  z-index: ${({ theme }) => theme.zIndex.overlay};
  padding: 6px 12px;
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ theme }) => theme.colors.text.primary};
  color: ${({ theme }) => theme.colors.background};
  font-size: 13px;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  white-space: nowrap;
  pointer-events: none;
  transform: translateY(-50%);
  box-shadow: ${({ theme }) => theme.shadows.md};
  animation: fp-tooltip-in ${({ theme }) => theme.motion.fast} ${OVERLAY_EASING};

  @keyframes fp-tooltip-in {
    from {
      opacity: 0;
      transform: translate(-4px, -50%);
    }
  }
`;

/* ---------- Sub-navigation ---------- */

export const SSubNav = styled.nav`
  display: none;

  ${({ theme }) => desktop(theme)} {
    position: fixed;
    inset: 0 auto 0 ${RAIL_WIDTH}px;
    z-index: 1;
    display: flex;
    flex-direction: column;
    width: ${SUBNAV_WIDTH}px;
    overflow-y: auto;
    /* Scrolling a long list to its end does not go on to the page. */
    overscroll-behavior: contain;
    ${({ theme }) => railSurface(theme)}
  }
`;

export const SSubNavHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: ${({ theme }) => theme.spacing[6]} ${({ theme }) => theme.spacing[5]}
    ${({ theme }) => theme.spacing[4]};

  > span {
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: 11px;
    font-weight: ${({ theme }) => theme.typography.weights.bold};
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  > h2 {
    font-size: ${({ theme }) => theme.typography.sizes.xl};
  }
`;

export const SSubList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[6]};
  list-style: none;

  > li[data-heading] {
    padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[4]}
      ${({ theme }) => theme.spacing[1]};
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: 12px;
    font-weight: ${({ theme }) => theme.typography.weights.bold};
    &:first-of-type {
      padding-top: 0;
    }
  }

  a {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[3]};
    min-height: 40px;
    padding: 0 ${({ theme }) => theme.spacing[4]};
    border-radius: ${({ theme }) => theme.radii.full};
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: 15px;
    font-weight: ${({ theme }) => theme.typography.weights.medium};
    text-decoration: none;
    transition:
      background-color ${({ theme }) => theme.motion.fast} ease,
      color ${({ theme }) => theme.motion.fast} ease;

    &::before {
      content: '';
      flex-shrink: 0;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
      opacity: 0.35;
      transition: opacity ${({ theme }) => theme.motion.fast} ease;
    }
    &:hover {
      background: ${({ theme }) => theme.colors.surface.secondary};
      color: ${({ theme }) => theme.colors.text.primary};
    }
    &:focus-visible {
      outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
      outline-offset: 1px;
    }
    &[aria-current='page'] {
      background: ${({ theme }) => theme.colors.accent.soft};
      color: ${({ theme }) => theme.colors.accent.onSoft};
      font-weight: ${({ theme }) => theme.typography.weights.bold};
      &::before {
        opacity: 1;
        background: ${({ theme }) => theme.colors.accent.strong};
      }
    }
  }
`;

/* ---------- Content ---------- */

export const SContent = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

export const SMain = styled.main<{ $maxWidth: number; $tabs: boolean }>`
  width: 100%;
  max-width: ${({ $maxWidth }) => $maxWidth}px;
  padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[4]}
    ${({ theme, $tabs }) =>
      $tabs
        ? `calc(${TAB_BAR_HEIGHT + 12}px + env(safe-area-inset-bottom) + ${theme.spacing[8]})`
        : theme.spacing[12]};

  ${({ theme }) => theme.media.md} {
    padding: ${({ theme }) => theme.spacing[6]} ${({ theme }) => theme.spacing[8]}
      ${({ theme, $tabs }) =>
        $tabs
          ? `calc(${TAB_BAR_HEIGHT + 12}px + env(safe-area-inset-bottom) + ${theme.spacing[8]})`
          : theme.spacing[16]};
  }
  ${({ theme }) => desktop(theme)} {
    padding: ${({ theme }) => theme.spacing[8]} ${({ theme }) => theme.spacing[10]}
      ${({ theme }) => theme.spacing[16]};
  }
`;

/* ---------- Phones / tablets ---------- */

export const STopBar = styled.header`
  position: sticky;
  top: 0;
  z-index: ${({ theme }) => theme.zIndex.header};
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  min-height: 64px;
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[3]};
  background: ${({ theme }) => theme.colors.background};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border.subtle};

  > a {
    display: inline-flex;
    margin-right: auto;
    padding-left: ${({ theme }) => theme.spacing[1]};
    text-decoration: none;
  }

  ${({ theme }) => desktop(theme)} {
    display: none;
  }
`;

export const SPills = styled.nav`
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  margin: 0 calc(-1 * ${({ theme }) => theme.spacing[4]}) ${({ theme }) => theme.spacing[5]};
  padding: 0 ${({ theme }) => theme.spacing[4]};
  overflow-x: auto;
  scrollbar-width: none;

  li {
    flex-shrink: 0;
    list-style: none;
  }
  li[data-heading] {
    display: none;
  }
  a {
    flex-shrink: 0;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    min-height: 40px;
    padding: 0 ${({ theme }) => theme.spacing[4]};
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme }) => theme.colors.surface.primary};
    box-shadow: inset 0 0 0 1px ${({ theme }) => theme.colors.border.subtle};
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    text-decoration: none;
  }
  a[aria-current='page'] {
    background: ${({ theme }) => theme.colors.accent.solid};
    box-shadow: none;
    color: ${({ theme }) => theme.colors.accent.onSolid};
  }

  ${({ theme }) => theme.media.md} {
    margin: 0 calc(-1 * ${({ theme }) => theme.spacing[8]}) ${({ theme }) => theme.spacing[6]};
    padding: 0 ${({ theme }) => theme.spacing[8]};
  }
  ${({ theme }) => desktop(theme)} {
    display: none;
  }
`;

export const STabBar = styled.nav`
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(12px + env(safe-area-inset-bottom));
  z-index: ${({ theme }) => theme.zIndex.header};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.surface.elevated};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  box-shadow: ${({ theme }) => theme.shadows.lg};

  ul {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    height: ${TAB_BAR_HEIGHT}px;
    padding: 6px;
    list-style: none;
  }
  a {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    height: 100%;
    border-radius: ${({ theme }) => theme.radii.lg};
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: 11px;
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    text-decoration: none;
  }
  a[aria-current='page'] {
    background: ${({ theme }) => theme.colors.accent.soft};
    color: ${({ theme }) => theme.colors.accent.onSoft};
    font-weight: ${({ theme }) => theme.typography.weights.bold};
  }

  ${({ theme }) => desktop(theme)} {
    display: none;
  }
`;

/* ---------- Drawer (phones, operations UI) ---------- */

export const SDrawerBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: ${({ theme }) => theme.zIndex.overlay};
  background: color-mix(in srgb, ${({ theme }) => theme.colors.overlay} 38%, transparent);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  opacity: 0;
  transition: opacity ${PRESENCE_MS}ms ${OVERLAY_EASING};
  &[data-open='true'] {
    opacity: 1;
  }
`;

export const SDrawer = styled.div`
  position: absolute;
  inset: 0 auto 0 0;
  display: grid;
  grid-template-columns: ${RAIL_WIDTH}px minmax(0, 1fr);
  width: min(88vw, ${RAIL_WIDTH + SUBNAV_WIDTH + 24}px);
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.lg};
  transform: translate3d(-100%, 0, 0);
  transition: transform ${PRESENCE_MS}ms ${OVERLAY_EASING};
  &[data-open='true'] {
    transform: none;
  }
  &:focus {
    outline: none;
  }

  > div:first-of-type {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[2]};
    padding: ${({ theme }) => theme.spacing[4]} 0;
    border-right: 1px solid ${({ theme }) => theme.colors.border.subtle};
    overflow-y: auto;
  }
  > nav {
    overflow-y: auto;
  }
`;

/* ---------- User menu ---------- */

export const SMenuAnchor = styled.div`
  position: relative;
  display: inline-flex;
`;

export const SMenu = styled.div<{ $placement: 'right' | 'below' }>`
  position: absolute;
  z-index: ${({ theme }) => theme.zIndex.overlay};
  width: 272px;
  padding: ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surface.elevated};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  box-shadow: ${({ theme }) => theme.shadows.lg};
  opacity: 0;
  transition:
    opacity ${PRESENCE_MS}ms ${OVERLAY_EASING},
    transform ${PRESENCE_MS}ms ${OVERLAY_EASING};
  ${({ $placement }) =>
    $placement === 'right'
      ? 'left: calc(100% + 14px); bottom: 0; transform-origin: left bottom; transform: translate3d(-6px, 0, 0) scale(0.97);'
      : 'right: 0; top: calc(100% + 8px); transform-origin: right top; transform: translate3d(0, -6px, 0) scale(0.97);'}

  &[data-open='true'] {
    opacity: 1;
    transform: none;
  }
`;

export const SMenuHeader = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[2]}
    ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[1]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border.subtle};

  > div {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  strong,
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  strong {
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
  div > span {
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: ${({ theme }) => theme.typography.sizes.xs};
  }
`;

export const menuRow = (theme: Theme) => css`
  display: flex;
  align-items: center;
  gap: ${theme.spacing[3]};
  width: 100%;
  min-height: 44px;
  padding: 0 ${theme.spacing[3]};
  border: 0;
  border-radius: ${theme.radii.sm};
  background: transparent;
  color: ${theme.colors.text.primary};
  font: inherit;
  font-size: ${theme.typography.sizes.sm};
  font-weight: ${theme.typography.weights.medium};
  text-align: left;
  text-decoration: none;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: ${theme.colors.surface.secondary};
    outline: none;
  }
  svg {
    color: ${theme.colors.text.muted};
  }
`;

export const SMenuList = styled.ul`
  display: flex;
  flex-direction: column;
  list-style: none;
  padding: 0;

  a,
  button {
    ${({ theme }) => menuRow(theme)}
  }
  [data-danger='true'] {
    color: ${({ theme }) => theme.colors.danger.text};
    svg {
      color: currentColor;
    }
  }
`;

export const SHidden = styled.span`
  ${visuallyHidden}
`;

export const SBanner = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[6]};
`;
