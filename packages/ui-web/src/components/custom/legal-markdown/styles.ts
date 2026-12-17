import styled from '@emotion/styled';

export const SDocument = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  color: ${({ theme }) => theme.colors.text.primary};
  line-height: ${({ theme }) => theme.typography.lineHeights.normal};

  h2,
  h3,
  h4 {
    margin-top: ${({ theme }) => theme.spacing[3]};
  }
  h2 {
    font-size: ${({ theme }) => theme.typography.sizes.xl};
  }
  h3 {
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
  h4 {
    font-size: ${({ theme }) => theme.typography.sizes.md};
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: ${({ theme }) => theme.spacing[1]};
    padding-left: ${({ theme }) => theme.spacing[5]};
  }
  a {
    color: ${({ theme }) => theme.colors.accent.text};
    text-decoration: underline;
    overflow-wrap: anywhere;
  }
`;
