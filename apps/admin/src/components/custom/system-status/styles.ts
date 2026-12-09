import styled from '@emotion/styled';

export type TTone = 'success' | 'warning' | 'danger' | 'info';

export const SHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[4]};
`;

export const STitle = styled.h2`
  font-size: ${({ theme }) => theme.typography.sizes.lg};
`;

export const SBadge = styled.span<{ $tone: TTone }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[1]};
  padding: 2px ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme, $tone }) => theme.colors[$tone].soft};
  color: ${({ theme, $tone }) => theme.colors[$tone].text};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};

  &::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
  }
`;

export const SList = styled.dl`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

export const SRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[2]} 0;
  border-top: 1px solid ${({ theme }) => theme.colors.border.subtle};

  dt {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SMessage = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  margin-bottom: ${({ theme }) => theme.spacing[3]};
`;

export const SMeta = styled.p`
  margin-top: ${({ theme }) => theme.spacing[3]};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  color: ${({ theme }) => theme.colors.text.muted};
`;
