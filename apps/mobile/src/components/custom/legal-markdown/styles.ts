import styled from '@emotion/native';

export const SBlocks = styled.View(({ theme }) => ({ gap: theme.spacingNumber[3] }));

export const SHeading = styled.Text<{ $level: 2 | 3 }>(({ theme, $level }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber[$level === 2 ? 'lg' : 'md'],
  color: theme.colors.text.primary,
  marginTop: theme.spacingNumber[2],
}));

export const SParagraph = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.md,
  lineHeight: theme.typography.sizesNumber.md * 1.5,
  color: theme.colors.text.primary,
}));

export const SBulletRow = styled.View(({ theme }) => ({
  flexDirection: 'row',
  gap: theme.spacingNumber[2],
  paddingLeft: theme.spacingNumber[2],
}));
