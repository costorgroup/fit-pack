import styled from '@emotion/styled';

export const SList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const SCategory = styled.li`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.md};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  background: ${({ theme }) => theme.colors.surface.primary};
`;

export const SToggle = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  align-self: flex-start;
  min-height: 44px;
  padding: 0 ${({ theme }) => theme.spacing[2]};
  margin-left: calc(-1 * ${({ theme }) => theme.spacing[2]});
  border: 0;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: transparent;
  color: ${({ theme }) => theme.colors.accent.text};
  font: inherit;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  cursor: pointer;

  svg {
    transition: transform ${({ theme }) => theme.motion.fast} ${({ theme }) => theme.motion.easing};
  }
  &[aria-expanded='true'] svg {
    transform: rotate(90deg);
  }
  &:hover {
    background: ${({ theme }) => theme.colors.surface.secondary};
  }
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent.focusRing};
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    svg {
      transition: none;
    }
  }
`;

export const SEntries = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const SEntry = styled.li`
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};

  > strong {
    display: block;
    margin-bottom: ${({ theme }) => theme.spacing[2]};
    overflow-wrap: anywhere;
  }
  code {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    color: ${({ theme }) => theme.colors.text.secondary};
    font-weight: ${({ theme }) => theme.typography.weights.regular};
  }
  dl {
    display: grid;
    grid-template-columns: minmax(96px, auto) 1fr;
    gap: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[3]};
    margin: 0;
  }
  dt {
    color: ${({ theme }) => theme.colors.text.muted};
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  a {
    color: ${({ theme }) => theme.colors.accent.text};
  }
`;

export const SEmpty = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SPolicy = styled.a`
  color: ${({ theme }) => theme.colors.accent.text};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
`;
