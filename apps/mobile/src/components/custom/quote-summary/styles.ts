import styled from '@emotion/native';

export const SStack = styled.View(({ theme }) => ({ gap: theme.spacingNumber[3] }));

export const SRow = styled.View(({ theme }) => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  gap: theme.spacingNumber[3],
}));

export const SLabel = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
  flexShrink: 1,
}));

export const SValue = styled.Text(({ theme }) => ({
  ...theme.typography.numeric.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.primary,
}));

export const STotalLabel = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.lg,
  color: theme.colors.text.primary,
}));

export const STotal = styled.Text(({ theme }) => ({
  ...theme.typography.numeric.medium,
  fontSize: theme.typography.sizesNumber['2xl'],
  color: theme.colors.text.primary,
}));

export const SDivider = styled.View(({ theme }) => ({
  height: 1,
  backgroundColor: theme.colors.border.subtle,
}));

export const SHeading = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));
