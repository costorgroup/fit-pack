import styled from '@emotion/styled';

export const SWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
  max-width: 720px;
`;

export const STitle = styled.h1`
  font-size: ${({ theme }) => theme.typography.sizes['2xl']};
  line-height: ${({ theme }) => theme.typography.lineHeights.tight};
  ${({ theme }) => theme.media.md} {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
`;

export const SDescription = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
`;

export const SStatus = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[3]};
  align-items: flex-start;
`;

export const SStatusText = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[1]};
  color: ${({ theme }) => theme.colors.text.secondary};

  strong {
    color: ${({ theme }) => theme.colors.text.primary};
  }
`;
