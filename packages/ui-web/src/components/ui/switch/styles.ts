import styled from '@emotion/styled';

export const SLabel = styled.label`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[4]};
  min-height: ${({ theme }) => theme.minTouchTarget}px;
  cursor: pointer;

  &:has(input:disabled) {
    cursor: not-allowed;
    opacity: 0.5;
  }
`;

export const SText = styled.span`
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
`;

export const SDescription = styled.span`
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.regular};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

/** The real checkbox (role="switch") covers the track, transparent, to receive input. */
export const SInput = styled.input`
  position: absolute;
  z-index: 1;
  top: 50%;
  right: 0;
  width: 52px;
  height: 32px;
  margin: 0;
  transform: translateY(-50%);
  opacity: 0;
  cursor: inherit;
`;

export const STrack = styled.span`
  position: relative;
  flex-shrink: 0;
  width: 52px;
  height: 32px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.border.strong};
  transition: background-color ${({ theme }) => theme.motion.normal}
    ${({ theme }) => theme.motion.easing};

  &::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
    transition: transform ${({ theme }) => theme.motion.normal}
      ${({ theme }) => theme.motion.easing};
  }
  input:checked + & {
    background: ${({ theme }) => theme.colors.accent.strong};
  }
  input:checked + &::after {
    transform: translateX(20px);
  }
  input:active + &::after {
    width: 30px;
  }
  input:checked:active + &::after {
    transform: translateX(16px);
  }
  input:focus-visible + & {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
`;
