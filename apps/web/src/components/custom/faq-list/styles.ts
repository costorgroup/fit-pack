import styled from '@emotion/styled';

export const SFaq = styled.div`
  max-width: 760px;
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};

  h1 {
    font-size: ${({ theme }) => theme.typography.sizes['3xl']};
  }
  h2 {
    font-size: ${({ theme }) => theme.typography.sizes.lg};
    margin-bottom: ${({ theme }) => theme.spacing[2]};
  }
`;

export const SItem = styled.details`
  border-bottom: 1px solid ${({ theme }) => theme.colors.border.subtle};
  padding: ${({ theme }) => theme.spacing[3]} 0;

  summary {
    cursor: pointer;
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    color: ${({ theme }) => theme.colors.text.primary};
  }
  p {
    margin-top: ${({ theme }) => theme.spacing[2]};
    color: ${({ theme }) => theme.colors.text.secondary};
    line-height: 1.6;
  }
`;
