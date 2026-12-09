import styled from '@emotion/styled';

export const SHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[6]};
`;

export const STitle = styled.h1`
  font-size: ${({ theme }) => theme.typography.sizes['2xl']};
  ${({ theme }) => theme.media.md} {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
`;

export const SDescription = styled.p`
  margin-top: ${({ theme }) => theme.spacing[1]};
  color: ${({ theme }) => theme.colors.text.secondary};
`;
