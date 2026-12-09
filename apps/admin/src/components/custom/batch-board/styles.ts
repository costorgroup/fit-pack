import styled from '@emotion/styled';

export const SBatchHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};

  h3 {
    font-size: ${({ theme }) => theme.typography.sizes.lg};
  }
  p {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
`;

export const SSteps = styled.details`
  font-size: ${({ theme }) => theme.typography.sizes.sm};

  summary {
    cursor: pointer;
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
  ol {
    margin-top: ${({ theme }) => theme.spacing[2]};
    padding-left: ${({ theme }) => theme.spacing[5]};
    display: grid;
    gap: ${({ theme }) => theme.spacing[1]};
  }
`;

export const SCheckList = styled.ul`
  list-style: none;
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: ${({ theme }) => theme.typography.sizes.sm};

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${({ theme }) => theme.spacing[2]};
  }
`;

export const SShort = styled.span`
  color: ${({ theme }) => theme.colors.danger.text};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
`;
