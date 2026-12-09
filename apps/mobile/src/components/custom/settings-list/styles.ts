import styled from '@emotion/native';

export const SSection = styled.View(({ theme }) => ({ gap: theme.spacingNumber[2] }));

export const SSectionTitle = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: 12,
  letterSpacing: 0.6,
  marginLeft: theme.spacingNumber[1],
  color: theme.colors.text.secondary,
}));

export const SCard = styled.View(({ theme }) => ({
  overflow: 'hidden',
  borderRadius: theme.radii.lgNumber,
  borderWidth: 1,
  borderColor: theme.colors.border.subtle,
  backgroundColor: theme.colors.surface.primary,
}));

export const SRow = styled.View(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacingNumber[3],
  minHeight: 56,
  paddingHorizontal: theme.spacingNumber[4],
  paddingVertical: theme.spacingNumber[2],
}));

export const SDivider = styled.View(({ theme }) => ({
  height: 1,
  marginLeft: 64,
  backgroundColor: theme.colors.border.subtle,
}));

export const STile = styled.View<{ danger: boolean }>(({ theme, danger }) => ({
  width: 34,
  height: 34,
  borderRadius: theme.radii.mdNumber,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: danger ? theme.colors.danger.soft : theme.colors.surface.secondary,
}));

export const SLabels = styled.View({ flex: 1, gap: 2 });

export const SLabel = styled.Text<{ danger: boolean }>(({ theme, danger }) => ({
  ...theme.typography.fonts.medium,
  fontSize: theme.typography.sizesNumber.md,
  color: danger ? theme.colors.danger.text : theme.colors.text.primary,
}));

export const SDetail = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));

export const SValue = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
  maxWidth: '45%',
}));

export const SNote = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: 12,
  marginHorizontal: theme.spacingNumber[1],
  color: theme.colors.text.muted,
}));

export const SSearch = styled.View(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacingNumber[2],
  minHeight: 48,
  paddingHorizontal: theme.spacingNumber[4],
  borderRadius: theme.radii.lgNumber,
  borderWidth: 1,
  borderColor: theme.colors.border.subtle,
  backgroundColor: theme.colors.surface.secondary,
}));

export const SSearchInput = styled.TextInput(({ theme }) => ({
  flex: 1,
  paddingVertical: theme.spacingNumber[3],
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));
