import styled from '@emotion/styled';

export const SField = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
`;

export const SLabel = styled.label`
  position: relative;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  min-height: ${({ theme }) => theme.minTouchTarget}px;
  cursor: pointer;
  color: ${({ theme }) => theme.colors.text.primary};
  font-weight: ${({ theme }) => theme.typography.weights.medium};
`;

/**
 * The real input stays in the accessibility tree, receives focus and sits on top of SBox
 * (transparent) so pointer clicks land on the input itself; SBox only draws it.
 */
export const SInput = styled.input`
  position: absolute;
  z-index: 1;
  top: 50%;
  left: 0;
  width: 24px;
  height: 24px;
  margin: 0;
  transform: translateY(-50%);
  opacity: 0;
  cursor: pointer;
`;

export const SBox = styled.span<{ $invalid: boolean }>`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: ${({ theme }) => theme.radii.xs};
  border: 1.5px solid
    ${({ theme, $invalid }) => ($invalid ? theme.colors.danger.text : theme.colors.border.strong)};
  background: ${({ theme }) => theme.colors.surface.primary};
  color: transparent;
  transition:
    background-color ${({ theme }) => theme.motion.fast} ease,
    border-color ${({ theme }) => theme.motion.fast} ease,
    transform ${({ theme }) => theme.motion.fast} ${({ theme }) => theme.motion.easing};

  svg {
    width: 14px;
    height: 14px;
  }

  input:checked + & {
    background: ${({ theme }) => theme.colors.accent.solid};
    border-color: ${({ theme }) => theme.colors.accent.strong};
    color: ${({ theme }) => theme.colors.accent.onSolid};
  }
  input:active + & {
    transform: scale(0.92);
  }
  input:focus-visible + & {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
  input:disabled + & {
    opacity: 0.5;
  }
`;

export const SError = styled.p`
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  color: ${({ theme }) => theme.colors.danger.text};
`;
