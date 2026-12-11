import styled from '@emotion/styled';
import { controlStyles, focusRing } from '../field/styles';

export const SRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
`;

export const SBox = styled.input<{ $invalid: boolean }>`
  ${({ theme, $invalid }) => controlStyles(theme, $invalid)}
  width: clamp(40px, 12vw, 52px);
  min-width: 0;
  height: 58px;
  padding: 0;
  text-align: center;
  font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
  font-size: ${({ theme }) => theme.typography.sizes['2xl']};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  font-variant-numeric: tabular-nums;
  caret-color: transparent;

  &:focus {
    ${({ theme, $invalid }) => focusRing(theme, $invalid)}
  }
  &:disabled {
    background: ${({ theme }) => theme.colors.surface.secondary};
    cursor: not-allowed;
  }
`;

export const SDash = styled.span`
  color: ${({ theme }) => theme.colors.text.muted};
  font-size: ${({ theme }) => theme.typography.sizes.xl};
  user-select: none;
`;
