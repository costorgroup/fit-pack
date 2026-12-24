import styled from '@emotion/styled';

export const SWrap = styled.div`
  position: relative;
`;

export const SList = styled.div`
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  left: 0;
  z-index: 1000;
  max-height: 300px;
  overflow-y: auto;
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surface.elevated};
  box-shadow: ${({ theme }) => theme.shadows.lg};
  &[hidden] {
    display: none;
  }
  > ul {
    margin: 0;
    padding: ${({ theme }) => theme.spacing[1]};
    list-style: none;
    transition: opacity 120ms ease;
    &:empty {
      display: none;
    }
  }
  > ul[data-stale='true'] {
    opacity: 0.55;
  }
`;

export const SMessage = styled.p`
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SStatus = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;

export const SOption = styled.li`
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 44px;
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  line-height: 1.3;
  cursor: pointer;
  &[aria-selected='true'] {
    background: ${({ theme }) => theme.colors.accent.soft};
    color: ${({ theme }) => theme.colors.accent.onSoft};
  }
  small {
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.regular};
    opacity: 0.8;
  }
`;

export const SSpin = styled.span`
  width: 20px;
  height: 20px;
  border: 2.5px solid ${({ theme }) => theme.colors.border.subtle};
  border-top-color: ${({ theme }) => theme.colors.accent.solid};
  border-radius: 50%;
  animation: fp-suggest-spin 700ms linear infinite;
  @keyframes fp-suggest-spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation-duration: 2.4s;
  }
`;
