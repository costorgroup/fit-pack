import styled from '@emotion/native';

export const STitle = styled.Text(({ theme }) => ({
  fontSize: theme.typography.sizesNumber['3xl'],
  ...theme.typography.display.bold,
  letterSpacing: theme.typography.letterSpacing.tightNumber,
  color: theme.colors.text.primary,
}));

export const SLead = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.secondary,
}));

export const SLinkText = styled.Text(({ theme }) => ({
  fontSize: theme.typography.sizesNumber.md,
  ...theme.typography.fonts.semibold,
  color: theme.colors.accent.text,
  paddingVertical: theme.spacingNumber[2],
}));

export const SRow = styled.View(({ theme }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  gap: theme.spacingNumber[2],
}));

export const SCardTitle = styled.Text(({ theme }) => ({
  fontSize: theme.typography.sizesNumber.lg,
  ...theme.typography.display.semibold,
  color: theme.colors.text.primary,
}));

export const SHint = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));

export const SBodyText = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));

/** Label/value pair on one line (facts, totals). */
export const SFact = styled.View(({ theme }) => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  gap: theme.spacingNumber[3],
  paddingVertical: theme.spacingNumber[1],
}));

export const SStrong = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
  flexShrink: 1,
  textAlign: 'right',
}));
