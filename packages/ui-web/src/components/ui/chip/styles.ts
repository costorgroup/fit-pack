import styled from '@emotion/styled';

export const SChip = styled.button<{ $selected: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  min-height: 40px;
  padding: 0 ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.full};
  border: 1.5px solid
    ${({ theme, $selected }) =>
      $selected ? theme.colors.accent.strong : theme.colors.border.subtle};
  background: ${({ theme, $selected }) =>
    $selected ? theme.colors.accent.soft : theme.colors.surface.primary};
  color: ${({ theme, $selected }) =>
    $selected ? theme.colors.accent.onSoft : theme.colors.text.primary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color ${({ theme }) => theme.motion.fast} ease,
    border-color ${({ theme }) => theme.motion.fast} ease,
    transform ${({ theme }) => theme.motion.fast} ${({ theme }) => theme.motion.easing};

  svg {
    width: 16px;
    height: 16px;
  }
  &:hover:not(:disabled) {
    border-color: ${({ theme, $selected }) =>
      $selected ? theme.colors.accent.strong : theme.colors.border.strong};
  }
  &:active:not(:disabled) {
    transform: scale(0.96);
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export const SCheck = styled.svg`
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
`;
