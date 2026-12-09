import styled from '@emotion/styled';
import { controlStyles, focusRing } from '../field/styles';

export const STextarea = styled.textarea<{ $invalid: boolean }>`
  ${({ theme, $invalid }) => controlStyles(theme, $invalid)}
  min-height: 120px;
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  line-height: ${({ theme }) => theme.typography.lineHeights.normal};
  resize: vertical;

  &:focus-visible,
  &:focus {
    ${({ theme, $invalid }) => focusRing(theme, $invalid)}
  }
`;
