import styled from '@emotion/native';

export const SStep = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.xs,
  color: theme.colors.accent.text,
  textTransform: 'uppercase',
  letterSpacing: 0.6,
}));

export const SBusy = styled.ActivityIndicator({ marginVertical: 24 });
