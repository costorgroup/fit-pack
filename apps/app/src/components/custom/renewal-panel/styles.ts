import styled from '@emotion/styled';

export const SPage = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[6]};
  max-width: 720px;
`;

export const SHeader = styled.header`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};

  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SNote = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SChange = styled.span`
  display: block;
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;
