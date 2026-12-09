import styled from '@emotion/styled';
import { controlStyles, focusRing } from '../field/styles';

export const SWrap = styled.div`
  position: relative;
  display: flex;
`;

/**
 * Native <select>: full keyboard, screen-reader and mobile picker support for free. Only the
 * closed state is styled; the open list is the platform's own.
 */
export const SSelect = styled.select<{ $invalid: boolean; $placeholder: boolean }>`
  ${({ theme, $invalid }) => controlStyles(theme, $invalid)}
  appearance: none;
  padding-right: 48px;
  cursor: pointer;
  color: ${({ theme, $placeholder }) =>
    $placeholder ? theme.colors.text.muted : theme.colors.text.primary};

  &:focus-visible,
  &:focus {
    ${({ theme, $invalid }) => focusRing(theme, $invalid)}
  }
  option {
    color: ${({ theme }) => theme.colors.text.primary};
  }
`;

export const SChevron = styled.svg`
  position: absolute;
  top: 50%;
  right: 16px;
  width: 20px;
  height: 20px;
  transform: translateY(-50%);
  pointer-events: none;
  fill: none;
  stroke: ${({ theme }) => theme.colors.text.secondary};
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
`;
