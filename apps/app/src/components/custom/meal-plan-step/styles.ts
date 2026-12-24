import styled from '@emotion/styled';

/** Package picture with the number of meals per day. */
export const SMeals = styled.span`
  position: relative;
  display: inline-grid;
  place-items: center;

  > span {
    position: absolute;
    right: -14px;
    bottom: -12px;
    min-width: 28px;
    height: 24px;
    padding: 0 6px;
    border-radius: 999px;
    background: ${({ theme }) => theme.colors.accent.solid};
    color: ${({ theme }) => theme.colors.accent.onSolid};
    font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
    font-size: 12px;
    font-weight: ${({ theme }) => theme.typography.weights.medium};
    line-height: 24px;
    text-align: center;
  }
`;

export const SNote = styled.p`
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
  text-align: center;
`;
