import { css, type Theme } from '@emotion/react';
import styled from '@emotion/styled';
import type { TChoiceTileTone } from './types';

export const SFieldset = styled.fieldset`
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
`;

export const SLegend = styled.legend<{ $hidden: boolean }>`
  margin-bottom: ${({ theme }) => theme.spacing[3]};
  padding: 0;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  ${({ $hidden }) =>
    $hidden
      ? 'position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0);'
      : ''}
`;

export const SGrid = styled.div<{ $size: 'md' | 'lg' }>`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: ${({ $size }) =>
    $size === 'lg'
      ? 'repeat(auto-fit, minmax(150px, 220px))'
      : 'repeat(auto-fill, minmax(104px, 1fr))'};
  justify-content: center;

  ${({ theme }) => theme.media.sm} {
    grid-template-columns: ${({ $size }) =>
      $size === 'lg'
        ? 'repeat(auto-fit, minmax(180px, 220px))'
        : 'repeat(auto-fill, minmax(120px, 1fr))'};
  }
`;

const toneColor = (theme: Theme, tone: TChoiceTileTone) =>
  tone === 'select' ? theme.colors.accent.strong : theme.colors.danger.solid;

export const STile = styled.label<{
  $tone: TChoiceTileTone;
  $size: 'md' | 'lg';
  $disabled: boolean;
}>`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[2]};
  min-height: ${({ $size }) => ($size === 'lg' ? 176 : 132)}px;
  padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.radii.md};
  border: 2px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.primary};
  text-align: center;
  cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'pointer')};
  opacity: ${({ $disabled }) => ($disabled ? 0.45 : 1)};
  user-select: none;
  transition:
    border-color ${({ theme }) => theme.motion.fast} ease,
    background-color ${({ theme }) => theme.motion.fast} ease,
    transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow ${({ theme }) => theme.motion.fast} ease;

  &:hover {
    ${({ $disabled, theme }) =>
      $disabled ? '' : `transform: translateY(-2px); box-shadow: ${theme.shadows.md};`}
  }
  &:active {
    transform: scale(0.97);
  }
  &:has(input:focus-visible) {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
  &:has(input:checked) {
    border-color: ${({ theme, $tone }) => toneColor(theme, $tone)};
    background: ${({ theme, $tone }) =>
      $tone === 'select'
        ? `color-mix(in srgb, ${theme.colors.accent.soft} 60%, ${theme.colors.surface.primary})`
        : `color-mix(in srgb, ${theme.colors.danger.soft} 70%, ${theme.colors.surface.primary})`};
  }

  /* Excluded foods fade and get crossed out; the badge carries the meaning too. */
  ${({ $tone }) =>
    $tone === 'exclude'
      ? css`
          &:has(input:checked) svg[data-illustration] {
            filter: grayscale(0.85);
            opacity: 0.55;
          }
          &:has(input:checked) [data-label] {
            text-decoration: line-through;
            text-decoration-thickness: 2px;
          }
        `
      : ''}
  &:has(input:checked) svg[data-illustration] {
    animation: fp-tile-pop 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  @keyframes fp-tile-pop {
    40% {
      transform: scale(1.14) rotate(-4deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    &:has(input:checked) svg[data-illustration] {
      animation: none;
    }
  }
`;

export const SInput = styled.input`
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: inherit;
`;

export const SLabel = styled.span`
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  line-height: 1.25;
`;

export const SCaption = styled.span`
  color: ${({ theme }) => theme.colors.text.muted};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  line-height: 1.3;
`;

export const SBadge = styled.span<{ $tone: TChoiceTileTone }>`
  position: absolute;
  top: 8px;
  right: 8px;
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: ${({ theme, $tone }) =>
    $tone === 'select' ? theme.colors.accent.solid : theme.colors.danger.solid};
  color: ${({ theme, $tone }) =>
    $tone === 'select' ? theme.colors.accent.onSolid : theme.colors.danger.onSolid};
  opacity: 0;
  transform: scale(0.4);
  transition:
    opacity ${({ theme }) => theme.motion.fast} ease,
    transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1);

  label:has(input:checked) > & {
    opacity: 1;
    transform: none;
  }
`;
