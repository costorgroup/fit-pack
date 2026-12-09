import styled from '@emotion/native';

export const STrigger = styled.Pressable(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6,
  marginRight: theme.spacingNumber[3],
  paddingLeft: 4,
  paddingRight: 10,
  paddingVertical: 4,
  borderRadius: 999,
  backgroundColor: theme.colors.accent.soft,
}));

export const SInitials = styled.Text(({ theme }) => ({
  width: 28,
  height: 28,
  borderRadius: 14,
  overflow: 'hidden',
  textAlign: 'center',
  lineHeight: 28,
  ...theme.typography.fonts.bold,
  fontSize: 12,
  color: theme.colors.accent.onSolid,
  backgroundColor: theme.colors.accent.solid,
}));

export const SName = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.accent.onSoft,
  maxWidth: 110,
}));

export const SBackdrop = styled.Pressable({
  flex: 1,
  justifyContent: 'flex-end',
  backgroundColor: 'rgba(0, 0, 0, 0.55)',
});

export const SSheet = styled.View(({ theme }) => ({
  gap: theme.spacingNumber[2],
  padding: theme.spacingNumber[5],
  borderTopLeftRadius: theme.radii.xlNumber,
  borderTopRightRadius: theme.radii.xlNumber,
  backgroundColor: theme.colors.surface.elevated,
}));

export const SSheetTitle = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.lg,
  color: theme.colors.text.primary,
  marginBottom: theme.spacingNumber[1],
}));

export const SPerson = styled.Pressable<{ selected: boolean }>(({ theme, selected }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacingNumber[3],
  minHeight: 52,
  paddingHorizontal: theme.spacingNumber[3],
  borderRadius: theme.radii.mdNumber,
  borderWidth: selected ? 2 : 1,
  borderColor: selected ? theme.colors.accent.strong : theme.colors.border.subtle,
  backgroundColor: selected ? theme.colors.accent.soft : theme.colors.surface.primary,
}));

export const SPersonText = styled.Text(({ theme }) => ({
  flex: 1,
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));
