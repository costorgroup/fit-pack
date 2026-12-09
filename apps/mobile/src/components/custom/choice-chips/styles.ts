import styled from '@emotion/native';

export const SGroup = styled.View(({ theme }) => ({ gap: theme.spacingNumber[2] }));

export const SLegend = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));

export const SChips = styled.View(({ theme }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: theme.spacingNumber[2],
}));

export const SEmpty = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.muted,
}));
