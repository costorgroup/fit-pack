import styled from '@emotion/styled';

export const SDetails = styled.dl`
  display: grid;
  grid-template-columns: minmax(90px, max-content) 1fr;
  gap: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[5]};
  margin: 0;

  dt {
    color: ${({ theme }) => theme.colors.text.muted};
  }

  dd {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

export const SSessions = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const SSession = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]} 0;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border.subtle};

  &:last-of-type {
    border-bottom: 0;
  }
`;
