import styled from '@emotion/native';

export const SStack = styled.View(({ theme }) => ({ gap: theme.spacingNumber[2] }));

export const SHead = styled.View(({ theme }) => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  gap: theme.spacingNumber[2],
}));

export const SName = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
  flexShrink: 1,
}));

export const SText = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));

export const SBadges = styled.View(({ theme }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: theme.spacingNumber[1],
}));

export const SPhoto = styled.View(({ theme }) => ({
  width: '100%',
  aspectRatio: 3 / 2,
  borderRadius: theme.radii.mdNumber,
  overflow: 'hidden',
  backgroundColor: theme.colors.surface.secondary,
}));
