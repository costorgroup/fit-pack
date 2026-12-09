import styled from '@emotion/native';

export const SChoices = styled.View(({ theme }) => ({
  flexDirection: 'row',
  gap: theme.spacingNumber[2],
}));

export const SChoice = styled.Pressable<{ selected: boolean }>(({ theme, selected }) => ({
  flex: 1,
  alignItems: 'center',
  gap: theme.spacingNumber[2],
  padding: theme.spacingNumber[2],
  borderRadius: theme.radii.lgNumber,
  borderWidth: 2,
  borderColor: selected ? theme.colors.accent.strong : theme.colors.border.subtle,
  backgroundColor: selected ? theme.colors.accent.soft : theme.colors.surface.primary,
}));

/** Miniature phone; `overflow: hidden` clips the two halves of the system preview. */
export const SPhone = styled.View(({ theme }) => ({
  width: '100%',
  aspectRatio: 0.62,
  flexDirection: 'row',
  overflow: 'hidden',
  borderRadius: theme.radii.mdNumber,
  borderWidth: 1,
  borderColor: theme.colors.border.strong,
}));

export const SHalf = styled.View({ flex: 1, overflow: 'hidden' });

export const SLabel = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.primary,
}));

export const SHint = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: 11,
  textAlign: 'center',
  color: theme.colors.text.secondary,
}));
