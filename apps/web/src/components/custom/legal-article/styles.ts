import styled from '@emotion/styled';

export const SArticle = styled.article`
  max-width: 760px;
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};

  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
    line-height: 1.15;
  }
`;

export const SMeta = styled.p`
  color: ${({ theme }) => theme.colors.text.muted};
  font-size: ${({ theme }) => theme.typography.sizes.sm};

  a {
    color: ${({ theme }) => theme.colors.accent.text};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
`;

export const SVersions = styled.ol`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 0;
  list-style: none;

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing[2]};
    padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
    border-radius: ${({ theme }) => theme.radii.md};
    background: ${({ theme }) => theme.colors.surface.primary};
    border: 1px solid ${({ theme }) => theme.colors.border.subtle};
  }
  a {
    color: ${({ theme }) => theme.colors.accent.text};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
  span {
    color: ${({ theme }) => theme.colors.text.muted};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
`;
