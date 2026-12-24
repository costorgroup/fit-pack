import styled from '@emotion/styled';

/** Buttons of a table row, kept on one line. */
export const SActions = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[1]};
`;
