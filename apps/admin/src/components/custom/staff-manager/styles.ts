import styled from '@emotion/styled';

export const SStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[6]};
`;

export const SRoleGrid = styled.fieldset`
  display: grid;
  gap: 0 ${({ theme }) => theme.spacing[4]};
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  border: 0;
  padding: 0;

  legend {
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
    margin-bottom: ${({ theme }) => theme.spacing[1]};
  }
`;

export const SBadges = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[1]};
`;

export const SPerson = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    font-weight: ${({ theme }) => theme.typography.weights.bold};
  }
  span {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SRowActions = styled.div`
  display: flex;
  flex-wrap: nowrap;
  gap: ${({ theme }) => theme.spacing[2]};
  white-space: nowrap;
`;

/** Search grows; the buttons keep their natural width. */
export const SToolbar = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};

  > :first-child {
    flex: 1 1 280px;
  }
  > :not(:first-child) {
    flex: 0 0 auto;
  }
`;
