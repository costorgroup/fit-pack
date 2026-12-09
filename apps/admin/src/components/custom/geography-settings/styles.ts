import styled from '@emotion/styled';

/** Two columns on wide screens: areas & zones next to kitchens. */
export const SColumns = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};
  grid-template-columns: minmax(0, 1fr);
  align-items: start;

  @media (min-width: 1400px) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
`;
