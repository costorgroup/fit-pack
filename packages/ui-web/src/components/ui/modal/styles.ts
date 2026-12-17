import styled from '@emotion/styled';
import { OVERLAY_EASING, PRESENCE_MS } from '../../../hooks/use-presence';
import type { TModalSize } from './types';

const WIDTH: Record<TModalSize, number> = { sm: 400, md: 520, lg: 720 };

/** Dimmed, blurred page behind the dialog; fades in. */
export const SBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: ${({ theme }) => theme.zIndex.modal};
  display: flex;
  align-items: center;
  justify-content: center;
  padding: ${({ theme }) => theme.spacing[4]};
  overflow-y: auto;
  background: color-mix(in srgb, ${({ theme }) => theme.colors.overlay} 38%, transparent);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  opacity: 0;
  transition: opacity ${PRESENCE_MS}ms ${OVERLAY_EASING};

  &[data-open='true'] {
    opacity: 1;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

/** The dialog rises and scales up slightly as the backdrop fades in. */
/** Header and actions stay put; only the body between them scrolls. */
export const SPanel = styled.div<{ $size: TModalSize }>`
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: ${({ $size }) => WIDTH[$size]}px;
  max-height: calc(100dvh - 32px);
  margin: auto;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.elevated};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  box-shadow: ${({ theme }) => theme.shadows.lg};
  transform: translate3d(0, 12px, 0) scale(0.96);
  transition: transform ${PRESENCE_MS}ms ${OVERLAY_EASING};

  &:focus {
    outline: none;
  }
  &[data-open='true'] {
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
    transform: none;
  }
`;

export const SHeader = styled.div`
  display: flex;
  flex-shrink: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[6]} ${({ theme }) => theme.spacing[6]}
    ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid transparent;
  transition: border-color ${({ theme }) => theme.motion.fast} ease;

  [data-overflow='true'] > & {
    border-bottom-color: ${({ theme }) => theme.colors.border.subtle};
  }
`;

export const SHeading = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
  min-width: 0;
  padding-top: ${({ theme }) => theme.spacing[1]};
`;

export const SMedia = styled.div`
  margin-bottom: ${({ theme }) => theme.spacing[3]};
`;

export const STitle = styled.h2`
  font-size: ${({ theme }) => theme.typography.sizes.xl};
`;

export const SDescription = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  line-height: ${({ theme }) => theme.typography.lineHeights.normal};
`;

export const SClose = styled.button`
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  margin: -4px -8px 0 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: ${({ theme }) => theme.colors.text.secondary};
  cursor: pointer;
  transition:
    background-color ${({ theme }) => theme.motion.fast} ease,
    color ${({ theme }) => theme.motion.fast} ease;

  &:hover {
    background: ${({ theme }) => theme.colors.surface.secondary};
    color: ${({ theme }) => theme.colors.text.primary};
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SBody = styled.div`
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
  min-width: 0;
  min-height: 0;
  padding: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[6]}
    ${({ theme }) => theme.spacing[5]};
  overflow-y: auto;
  overscroll-behavior: contain;

  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: -3px;
  }
`;

export const SActions = styled.div`
  display: flex;
  flex-shrink: 0;
  flex-direction: column-reverse;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[6]}
    ${({ theme }) => theme.spacing[6]};
  border-top: 1px solid transparent;
  transition: border-color ${({ theme }) => theme.motion.fast} ease;

  [data-overflow='true'] > & {
    border-top-color: ${({ theme }) => theme.colors.border.subtle};
  }

  ${({ theme }) => theme.media.sm} {
    flex-direction: row;
    justify-content: flex-end;
  }
`;
