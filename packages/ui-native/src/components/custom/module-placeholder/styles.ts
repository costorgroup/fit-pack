import styled from '@emotion/native';

export const STitle = styled.Text(({ theme }) => ({
  fontSize: theme.typography.sizesNumber['2xl'],
  ...theme.typography.display.bold,
  letterSpacing: theme.typography.letterSpacing.tightNumber,
  color: theme.colors.text.primary,
}));

export const SDescription = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.secondary,
}));

export const SBadge = styled.Text(({ theme }) => ({
  alignSelf: 'flex-start',
  paddingHorizontal: 10,
  paddingVertical: 3,
  borderRadius: theme.radii.fullNumber,
  overflow: 'hidden',
  backgroundColor: theme.colors.highlight.soft,
  color: theme.colors.highlight.text,
  fontSize: theme.typography.sizesNumber.xs,
  ...theme.typography.fonts.bold,
}));

export const SStatusTitle = styled.Text(({ theme }) => ({
  fontSize: theme.typography.sizesNumber.md,
  ...theme.typography.fonts.semibold,
  color: theme.colors.text.primary,
}));

export const SStatusBody = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));
