import styled from '@emotion/styled';

export const SCredits = styled.details`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.xs};
  summary {
    cursor: pointer;
  }
  ul {
    margin-top: ${({ theme }) => theme.spacing[2]};
    padding-left: ${({ theme }) => theme.spacing[4]};
  }
`;
