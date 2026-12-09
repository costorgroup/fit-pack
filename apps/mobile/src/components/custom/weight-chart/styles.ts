import styled from '@emotion/native';

export const SWrap = styled.View({ width: '100%' });

export const SReadout = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.medium,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
  minHeight: 20,
}));
