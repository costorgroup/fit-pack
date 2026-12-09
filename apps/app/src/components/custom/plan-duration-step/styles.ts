import styled from '@emotion/styled';

export const SPromo = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};

  > div {
    width: 100%;
  }
`;

export const SPromoToggle = styled.button`
  border: 0;
  background: none;
  color: ${({ theme }) => theme.colors.accent.text};
  font: inherit;
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
`;
