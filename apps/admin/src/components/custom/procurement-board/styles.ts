import styled from '@emotion/styled';

/** Pack count editor: a narrow number field; the reason field appears below when changed. */
export const SPacks = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  width: 11rem;

  > :first-of-type {
    width: 6rem;
  }
`;
