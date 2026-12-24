import styled from '@emotion/styled';

export const SHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[6]};
  ${({ theme }) => theme.media.md} {
    flex-wrap: nowrap;
  }
`;

export const SActions = styled.div`
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]};
  &:empty {
    display: none;
  }
`;

export const STitle = styled.h1`
  font-size: ${({ theme }) => theme.typography.sizes['2xl']};
  ${({ theme }) => theme.media.md} {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
`;

export const SDescription = styled.p`
  margin-top: ${({ theme }) => theme.spacing[1]};
  max-width: 72ch;
  color: ${({ theme }) => theme.colors.text.secondary};
`;
