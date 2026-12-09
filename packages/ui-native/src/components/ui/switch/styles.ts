import styled from '@emotion/native';

export const SRow = styled.Pressable(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacingNumber[4],
  minHeight: theme.minTouchTarget,
}));

export const SText = styled.View({ flex: 1, gap: 2 });

export const SLabel = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));

export const SDescription = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));
