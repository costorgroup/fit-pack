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

  /* Autofill: browsers tint only the inner <input>, which leaves the padding blank and spills
     past the rounded corner. The whole box carries the tint instead (two rules: a browser that
     does not know one pseudo-class must not drop the other). */
  &:has(input:-webkit-autofill) {
    background: ${({ theme }) => theme.colors.info.soft};
  }
  &:has(input:autofill) {
    background: ${({ theme }) => theme.colors.info.soft};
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
  /* type="search": no browser-drawn clear "×" or icon (they ignore the theme colors). */
  &::-webkit-search-cancel-button,
  &::-webkit-search-decoration {
    -webkit-appearance: none;
    appearance: none;
  }

  /* Keep the browser's own autofill background off this element (the box above is tinted) and
     the theme's text color, also in dark mode. The background change is delayed "forever"
     because browsers do not let pages restyle it directly. */
  &:-webkit-autofill,
  &:-webkit-autofill:hover,
  &:-webkit-autofill:focus {
    -webkit-text-fill-color: ${({ theme }) => theme.colors.text.primary};
    caret-color: ${({ theme }) => theme.colors.text.primary};
    transition: background-color 600000s 0s;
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
