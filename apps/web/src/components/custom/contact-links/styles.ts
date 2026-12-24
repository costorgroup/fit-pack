import styled from '@emotion/styled';

export const SGlyph = styled.svg<{ $filled: boolean }>`
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  fill: ${({ $filled }) => ($filled ? 'currentColor' : 'none')};
  stroke: ${({ $filled }) => ($filled ? 'none' : 'currentColor')};
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
`;

export const SLinks = styled.ul<{ $look: 'icons' | 'list' }>`
  display: flex;
  flex-flow: ${({ $look }) => ($look === 'icons' ? 'row wrap' : 'column')};
  gap: ${({ theme, $look }) => ($look === 'icons' ? theme.spacing[2] : theme.spacing[1])};
  padding: 0;
  list-style: none;
  a {
    display: inline-flex;
    align-items: center;
    justify-content: ${({ $look }) => ($look === 'icons' ? 'center' : 'flex-start')};
    gap: ${({ theme }) => theme.spacing[4]};
    min-width: 44px;
    min-height: ${({ $look }) => ($look === 'icons' ? 44 : 60)}px;
    border-radius: ${({ theme }) => theme.radii.full};
    color: ${({ theme }) => theme.colors.text.primary};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    text-decoration: none;
    transition: transform ${({ theme }) => theme.motion.fast} ${({ theme }) => theme.motion.easing};
    ${({ theme, $look }) =>
      $look === 'icons' ? `background: ${theme.colors.surface.secondary};` : ''}
  }
  a:hover {
    transform: ${({ $look }) => ($look === 'icons' ? 'translateY(-2px)' : 'translateX(4px)')};
  }
  a:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
  span {
    display: grid;
  }
  small {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.regular};
  }
`;
