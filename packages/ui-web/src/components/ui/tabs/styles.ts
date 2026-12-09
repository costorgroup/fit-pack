import styled from '@emotion/styled';

export const SList = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[1]};
  padding: 4px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surface.secondary};
  overflow-x: auto;
  scrollbar-width: none;
`;

export const STab = styled.button`
  display: inline-flex;
  flex: 1 0 auto;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[2]};
  min-height: 40px;
  padding: 0 ${({ theme }) => theme.spacing[4]};
  border: 0;
  border-radius: ${({ theme }) => theme.radii.full};
  background: transparent;
  color: ${({ theme }) => theme.colors.text.secondary};
  font: inherit;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color ${({ theme }) => theme.motion.fast} ease,
    color ${({ theme }) => theme.motion.fast} ease,
    box-shadow ${({ theme }) => theme.motion.fast} ease;

  &:hover {
    color: ${({ theme }) => theme.colors.text.primary};
  }
  &[aria-selected='true'] {
    background: ${({ theme }) => theme.colors.surface.primary};
    color: ${({ theme }) => theme.colors.text.primary};
    box-shadow: ${({ theme }) => theme.shadows.sm};
  }
  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 1px;
  }

  > em {
    min-width: 20px;
    padding: 0 6px;
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme }) => theme.colors.accent.soft};
    color: ${({ theme }) => theme.colors.accent.onSoft};
    font-size: 11px;
    font-style: normal;
    line-height: 20px;
  }
`;

export const SPanel = styled.div<{ $minHeight?: number }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
  padding-top: ${({ theme }) => theme.spacing[5]};
  min-height: ${({ $minHeight }) => ($minHeight ? `${$minHeight}px` : 'auto')};
  animation: fp-tab-in 220ms cubic-bezier(0.22, 1, 0.36, 1);

  &:focus-visible {
    outline: none;
  }
  @keyframes fp-tab-in {
    from {
      opacity: 0;
      transform: translate3d(0, 6px, 0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
