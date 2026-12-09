import styled from '@emotion/styled';

export const SStopCard = styled.li<{ $current?: boolean }>`
  list-style: none;
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[4]};
  border: ${({ theme, $current }) =>
    $current
      ? `2px solid ${theme.colors.accent.strong}`
      : `1px solid ${theme.colors.border.subtle}`};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surface.primary};

  h3 {
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
`;

export const SStops = styled.ol`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: 0;
`;

export const SBox = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surface.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SCash = styled.p`
  font-size: ${({ theme }) => theme.typography.sizes.lg};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
  color: ${({ theme }) => theme.colors.warning.text};
`;

export const SActions = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
`;

export const SNavLink = styled.a`
  color: ${({ theme }) => theme.colors.accent.text};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
`;

export const SStatGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};

  > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
`;

/** Map buttons: side by side when there is room, stacked on a phone. */
export const SMapActions = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
`;
