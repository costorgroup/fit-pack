import styled from '@emotion/styled';
import { controlStyles, focusRing } from '../field/styles';

/** The visible box; the real <input> inside is borderless so adornments sit within it. */
export const SGroup = styled.div<{ $invalid: boolean; $disabled: boolean }>`
  ${({ theme, $invalid }) => controlStyles(theme, $invalid)}
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 0 ${({ theme }) => theme.spacing[1]} 0 ${({ theme }) => theme.spacing[4]};
  cursor: text;
  ${({ theme, $disabled }) =>
    $disabled ? `background: ${theme.colors.surface.secondary}; cursor: not-allowed;` : ''}

  &:focus-within {
    ${({ theme, $invalid }) => focusRing(theme, $invalid)}
  }
`;

export const SInput = styled.input`
  flex: 1;
  min-width: 0;
  height: 50px;
  padding: 0 ${({ theme }) => theme.spacing[3]} 0 0;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: inherit;

  &::placeholder {
    color: ${({ theme }) => theme.colors.text.muted};
    font-weight: ${({ theme }) => theme.typography.weights.regular};
  }
  &:disabled {
    cursor: not-allowed;
  }
`;

export const SAdornment = styled.span`
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  color: ${({ theme }) => theme.colors.text.muted};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};

  &:last-child {
    padding-right: ${({ theme }) => theme.spacing[3]};
  }
  &:has(button):last-child {
    padding-right: 0;
  }
  svg {
    width: 20px;
    height: 20px;
  }
`;
