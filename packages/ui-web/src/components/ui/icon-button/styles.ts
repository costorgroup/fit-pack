import styled from '@emotion/styled';
import { BUTTON_HEIGHT, buttonBase, type TStyledButtonProps } from '../button/styles';

export const SIconButton = styled.button<Omit<TStyledButtonProps, '$fullWidth'>>`
  ${({ theme, $variant, $size }) => buttonBase(theme, $variant, $size)}
  width: ${({ $size }) => Math.max(BUTTON_HEIGHT[$size], 44)}px;
  min-height: ${({ $size }) => Math.max(BUTTON_HEIGHT[$size], 44)}px;
  padding: 0;
  border-radius: 50%;
`;
