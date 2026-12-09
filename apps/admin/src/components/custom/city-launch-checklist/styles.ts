import styled from '@emotion/styled';

export const SChecks = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

export const SCheck = styled.li`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => `${theme.spacing[2]} 0`};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border.subtle};

  &:last-of-type {
    border-bottom: 0;
  }
`;

export const SCheckText = styled.div`
  display: grid;
  gap: 2px;
  min-width: 0;
`;
