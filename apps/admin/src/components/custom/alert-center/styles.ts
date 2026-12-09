import styled from '@emotion/styled';

export const SAlertList = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  list-style: none;
  padding: 0;

  li {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[3]};
  }
`;
