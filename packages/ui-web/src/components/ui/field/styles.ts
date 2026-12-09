import { css, type Theme } from '@emotion/react';
import styled from '@emotion/styled';

export const SField = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  min-width: 0;
`;

export const SLabelRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const visuallyHidden = `
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;

export const SLabel = styled.label<{ $hidden: boolean }>`
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  color: ${({ theme }) => theme.colors.text.primary};
  ${({ $hidden }) => ($hidden ? visuallyHidden : '')}
`;

export const SAside = styled.span`
  font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  color: ${({ theme }) => theme.colors.text.muted};
`;

export const SHint = styled.p`
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

export const SError = styled.p`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  color: ${({ theme }) => theme.colors.danger.text};

  &::before {
    content: '!';
    display: inline-grid;
    place-items: center;
    flex-shrink: 0;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.danger.solid};
    color: ${({ theme }) => theme.colors.danger.onSolid};
    font-size: 11px;
    font-weight: 700;
  }
`;

/**
 * Shared look of text-like controls (input, select, textarea, input group). The resting
 * border keeps ≥ 3:1 against the surface (WCAG 1.4.11); focus adds a 2px ring + soft halo.
 */
export const controlStyles = (theme: Theme, invalid: boolean) => css`
  width: 100%;
  min-height: 52px;
  padding: 0 ${theme.spacing[4]};
  border-radius: ${theme.radii.md};
  border: 1px solid ${invalid ? theme.colors.danger.text : theme.colors.border.strong};
  background: ${theme.colors.surface.primary};
  color: ${theme.colors.text.primary};
  font-size: ${theme.typography.sizes.md};
  font-weight: ${theme.typography.weights.medium};
  transition:
    border-color ${theme.motion.fast} ease,
    box-shadow ${theme.motion.normal} ${theme.motion.easing},
    background-color ${theme.motion.fast} ease;

  &::placeholder {
    color: ${theme.colors.text.muted};
    font-weight: ${theme.typography.weights.regular};
  }
  &:hover:not(:disabled):not(:focus-within):not(:focus) {
    border-color: ${invalid ? theme.colors.danger.text : theme.colors.text.muted};
  }
  &:disabled,
  &[aria-disabled='true'] {
    background: ${theme.colors.surface.secondary};
    color: ${theme.colors.text.muted};
    cursor: not-allowed;
  }
`;

export const focusRing = (theme: Theme, invalid: boolean) => css`
  outline: none;
  border-color: ${invalid ? theme.colors.danger.text : theme.colors.accent.focusRing};
  box-shadow:
    0 0 0 1px ${invalid ? theme.colors.danger.text : theme.colors.accent.focusRing},
    0 0 0 5px ${invalid ? theme.colors.danger.soft : theme.colors.accent.soft};
`;
