import styled from '@emotion/styled';
import type { TSectionState } from './types';

export const SPage = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background:
    radial-gradient(
      1200px 400px at 50% -200px,
      color-mix(in srgb, ${({ theme }) => theme.colors.accent.brand} 14%, transparent),
      transparent
    ),
    ${({ theme }) => theme.colors.background};
`;

export const STop = styled.header`
  position: sticky;
  top: 0;
  z-index: ${({ theme }) => theme.zIndex.header};
  background: color-mix(in srgb, ${({ theme }) => theme.colors.background} 86%, transparent);
  backdrop-filter: saturate(1.4) blur(14px);
`;

export const STopInner = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[4]};
  max-width: 1120px;
  min-height: 72px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
`;

export const SMobileStep = styled.p`
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.2;
  text-align: center;

  span {
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: ${({ theme }) => theme.typography.sizes.xs};
  }
  strong {
    font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }

  ${({ theme }) => theme.media.lg} {
    display: none;
  }
`;

export const SSteps = styled.ol`
  display: none;
  list-style: none;
  padding: 0;

  ${({ theme }) => theme.media.lg} {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: ${({ theme }) => theme.spacing[2]};
  }
`;

export const SStep = styled.li<{ $state: TSectionState }>`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};

  &:not(:last-of-type)::after {
    content: '';
    width: 28px;
    height: 2px;
    border-radius: 2px;
    background: ${({ theme, $state }) =>
      $state === 'done' ? theme.colors.accent.strong : theme.colors.border.subtle};
  }
`;

export const SStepButton = styled.button<{ $state: TSectionState }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 4px 12px 4px 4px;
  border: 0;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme, $state }) =>
    $state === 'current' ? theme.colors.surface.primary : 'transparent'};
  box-shadow: ${({ theme, $state }) => ($state === 'current' ? theme.shadows.sm : 'none')};
  color: ${({ theme, $state }) =>
    $state === 'upcoming' ? theme.colors.text.muted : theme.colors.text.primary};
  font: inherit;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme, $state }) =>
    $state === 'current' ? theme.typography.weights.bold : theme.typography.weights.medium};
  white-space: nowrap;
  cursor: ${({ $state }) => ($state === 'done' ? 'pointer' : 'default')};

  &:enabled:hover {
    background: ${({ theme }) => theme.colors.surface.secondary};
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SMarker = styled.span<{ $state: TSectionState }>`
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
  background: ${({ theme, $state }) =>
    $state === 'upcoming' ? theme.colors.surface.secondary : theme.colors.accent.solid};
  color: ${({ theme, $state }) =>
    $state === 'upcoming' ? theme.colors.text.muted : theme.colors.accent.onSolid};
  box-shadow: ${({ theme, $state }) =>
    $state === 'current'
      ? `0 0 0 4px color-mix(in srgb, ${theme.colors.accent.brand} 25%, transparent)`
      : 'none'};
`;

/** Segment per section; the current one fills as its screens are answered. */
export const SProgress = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[2]};
`;

export const SSegment = styled.span<{ $fill: number }>`
  height: 6px;
  border-radius: 999px;
  overflow: hidden;
  background: ${({ theme }) => theme.colors.border.subtle};

  &::after {
    content: '';
    display: block;
    width: ${({ $fill }) => Math.round($fill * 100)}%;
    height: 100%;
    border-radius: inherit;
    background: ${({ theme }) => theme.colors.accent.strong};
    transition: width 480ms cubic-bezier(0.22, 1, 0.36, 1);
  }
`;

export const SExit = styled.button`
  display: inline-grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.sm};
  color: ${({ theme }) => theme.colors.text.secondary};
  cursor: pointer;
  transition:
    background-color ${({ theme }) => theme.motion.fast} ease,
    transform ${({ theme }) => theme.motion.fast} ease;

  &:hover {
    background: ${({ theme }) => theme.colors.surface.secondary};
    color: ${({ theme }) => theme.colors.text.primary};
  }
  &:active {
    transform: scale(0.94);
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;

export const SBody = styled.main`
  display: flex;
  flex: 1;
  flex-direction: column;
`;

export const SCenter = styled.div`
  display: grid;
  place-items: center;
  flex: 1;
  padding: ${({ theme }) => theme.spacing[8]};
`;

export const SBrandRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

/** Whose plan this is when setting one up for a household member. */
export const SFor = styled.span`
  align-self: flex-start;
  padding: 2px 10px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.accent.soft};
  color: ${({ theme }) => theme.colors.accent.onSoft};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
`;
