import styled from '@emotion/styled';

export const SPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[5]};
  max-width: 720px;

  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
`;

export const SList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  list-style: none;
  padding: 0;
`;

export const SItem = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surface.primary};
  border: 1px solid ${({ theme }) => theme.colors.border.subtle};

  b {
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-weight: ${({ theme }) => theme.typography.weights.medium};
    white-space: nowrap;
  }
`;

export const STotal = styled.p`
  display: flex;
  justify-content: space-between;
  font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  font-size: ${({ theme }) => theme.typography.sizes.xl};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
`;
