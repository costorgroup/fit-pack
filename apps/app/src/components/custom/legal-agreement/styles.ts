import styled from '@emotion/styled';

export const SGroup = styled.fieldset`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  margin: 0;
  padding: 0;
  border: 0;

  legend {
    padding: 0;
    margin-bottom: ${({ theme }) => theme.spacing[1]};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
    color: ${({ theme }) => theme.colors.text.secondary};
  }
`;

export const SRead = styled.button`
  align-self: flex-start;
  min-height: 32px;
  margin: calc(-1 * ${({ theme }) => theme.spacing[1]}) 0 ${({ theme }) => theme.spacing[1]} 36px;
  padding: 0;
  border: 0;
  background: transparent;
  color: ${({ theme }) => theme.colors.accent.text};
  font: inherit;
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  text-decoration: underline;
  cursor: pointer;
`;

export const SError = styled.p`
  color: ${({ theme }) => theme.colors.danger.text};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;
