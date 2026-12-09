import styled from '@emotion/styled';

export const SLoading = styled.div`
  display: flex;
  justify-content: center;
  padding: ${({ theme }) => theme.spacing[12]} 0;
  color: ${({ theme }) => theme.colors.text.secondary};
`;
