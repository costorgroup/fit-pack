import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';

// Every element is drawn in its final state; the animations only lead up to it.
const pop = keyframes`
  from { opacity: 0; transform: translateY(10px) scale(0.94); }
  to { opacity: 1; transform: none; }
`;
const grow = keyframes`from { transform: scaleX(0); }`;
const stamp = keyframes`
  0% { opacity: 0; transform: scale(0.2); }
  70% { transform: scale(1.2); }
  100% { opacity: 1; transform: none; }
`;
const spin = keyframes`from { transform: rotate(-50deg) scale(0.85); }`;
const drive = keyframes`from { left: 0; }`;
const scan = keyframes`
  0% { top: 0; opacity: 1; }
  45% { top: 100%; opacity: 1; }
  90% { top: 0; opacity: 1; }
  100% { top: 0; opacity: 0; }
`;

export const SPanel = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  width: 100%;
  max-width: 380px;
  padding: ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.md};
`;

export const SPills = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]};
`;

export const SPill = styled.span<{ $delay: number; $picked: boolean }>`
  padding: 6px 12px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme, $picked }) =>
    $picked ? theme.colors.accent.solid : theme.colors.surface.secondary};
  color: ${({ theme, $picked }) =>
    $picked ? theme.colors.accent.onSolid : theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  animation: ${pop} 450ms ${({ $delay }) => $delay}ms both;
`;

export const SLevel = styled.div<{ $width: number; $delay: number; $picked: boolean }>`
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  padding: ${({ theme }) => theme.spacing[3]};
  border: 2px solid
    ${({ theme, $picked }) => ($picked ? theme.colors.accent.solid : theme.colors.border.subtle)};
  border-radius: ${({ theme }) => theme.radii.md};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  span {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
  i {
    grid-column: 1 / -1;
    width: ${({ $width }) => $width}%;
    height: 6px;
    border-radius: 3px;
    background: ${({ theme }) => theme.colors.accent.brand};
    transform-origin: left;
    animation: ${grow} 800ms ${({ $delay }) => $delay}ms ease-out both;
  }
`;

export const SAllergen = styled.div<{ $blocked: boolean; $delay: number }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  span {
    text-decoration: ${({ $blocked }) => ($blocked ? 'line-through' : 'none')};
  }
  b {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 12px;
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme, $blocked }) =>
      $blocked ? theme.colors.highlight.soft : theme.colors.accent.soft};
    color: ${({ theme, $blocked }) =>
      $blocked ? theme.colors.highlight.text : theme.colors.accent.onSoft};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    animation: ${stamp} 450ms ${({ $delay }) => $delay}ms both;
  }
`;

export const SDishes = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[4]};
  width: 100%;
  max-width: 420px;
`;

export const SDish = styled.div<{ $picked: boolean }>`
  position: relative;
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[4]};
  border: 2px solid ${({ theme, $picked }) => ($picked ? theme.colors.accent.solid : 'transparent')};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};
  box-shadow: ${({ theme }) => theme.shadows.md};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  text-align: center;
`;

export const SPlate = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  border: 10px solid ${({ theme }) => theme.colors.surface.secondary};
  border-radius: 50%;
  animation: ${spin} 1100ms ${({ theme }) => theme.motion.easing} both;
  svg {
    width: 64%;
    height: auto;
  }
`;

export const SCheck = styled.span`
  position: absolute;
  top: -14px;
  right: -10px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.accent.solid};
  color: ${({ theme }) => theme.colors.accent.onSolid};
  animation: ${stamp} 500ms 1000ms both;
`;

export const SBox = styled.div`
  padding: ${({ theme }) => theme.spacing[6]} ${({ theme }) => theme.spacing[8]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.accent.solid};
  box-shadow: ${({ theme }) => theme.shadows.lg};
  animation: ${pop} 600ms both;
`;

export const SLabel = styled.div`
  position: relative;
  display: grid;
  gap: 10px;
  width: 200px;
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface.primary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  span {
    padding-bottom: 6px;
    border-bottom: 1px dashed ${({ theme }) => theme.colors.border.strong};
    color: ${({ theme }) => theme.colors.text.secondary};
  }
  svg {
    width: 100%;
    height: 36px;
  }
`;

/** Scanner beam: passes twice and disappears. */
export const SScan = styled.i`
  position: absolute;
  left: -14px;
  right: -14px;
  height: 3px;
  border-radius: 2px;
  background: ${({ theme }) => theme.colors.highlight.solid};
  opacity: 0;
  animation: ${scan} 2200ms 600ms ease-in-out;
`;

export const SRoad = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 72px;
  color: ${({ theme }) => theme.colors.accent.text};
  &::before {
    content: '';
    position: absolute;
    left: 0;
    right: 44px;
    top: 50%;
    border-top: 3px dashed ${({ theme }) => theme.colors.border.strong};
  }
`;

export const SVan = styled.span`
  position: absolute;
  left: calc(100% - 104px);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.accent.solid};
  color: ${({ theme }) => theme.colors.accent.onSolid};
  animation: ${drive} 1800ms 400ms ${({ theme }) => theme.motion.easing} both;
`;

export const SWindow = styled.p`
  display: flex;
  align-items: center;
  gap: 8px;
  color: ${({ theme }) => theme.colors.accent.text};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  animation: ${pop} 450ms 2100ms both;
`;
