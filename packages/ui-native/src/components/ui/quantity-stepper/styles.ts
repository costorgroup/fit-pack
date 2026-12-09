import styled from '@emotion/native';

export const SGroup = styled.View(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  alignSelf: 'flex-start',
  gap: theme.spacingNumber[1],
  padding: 4,
  borderRadius: theme.radii.fullNumber,
  backgroundColor: theme.colors.surface.secondary,
}));

export const SValue = styled.View({ minWidth: 56, alignItems: 'center' });

export const SNumber = styled.Text(({ theme }) => ({
  ...theme.typography.numeric.medium,
  fontSize: theme.typography.sizesNumber.lg,
  color: theme.colors.text.primary,
}));

export const SUnit = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: 11,
  color: theme.colors.text.muted,
}));
