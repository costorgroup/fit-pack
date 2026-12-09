import styled from '@emotion/styled';

export const SArticle = styled.article`
  max-width: 760px;
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  color: ${({ theme }) => theme.colors.text.primary};
  line-height: 1.65;

  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
    line-height: 1.15;
  }
  h2 {
    margin-top: ${({ theme }) => theme.spacing[4]};
    font-size: ${({ theme }) => theme.typography.sizes.xl};
  }
  h3 {
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
  ul {
    padding-left: ${({ theme }) => theme.spacing[5]};
    display: grid;
    gap: ${({ theme }) => theme.spacing[1]};
  }
  a {
    color: ${({ theme }) => theme.colors.accent.text};
  }
`;

export const SLead = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.lg};
`;

export const SMeta = styled.p`
  color: ${({ theme }) => theme.colors.text.muted};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;
