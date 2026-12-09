import styled from '@emotion/native';

export const SChip = styled.View<{ $selected: boolean; $pressed: boolean }>(
  ({ theme, $selected, $pressed }) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacingNumber[1],
    minHeight: 40,
    paddingHorizontal: theme.spacingNumber[4],
    borderRadius: theme.radii.fullNumber,
    borderWidth: 1.5,
    borderColor: $selected ? theme.colors.accent.strong : theme.colors.border.subtle,
    backgroundColor: $selected ? theme.colors.accent.soft : theme.colors.surface.primary,
    transform: [{ scale: $pressed ? 0.96 : 1 }],
  }),
);

export const SLabel = styled.Text<{ $selected: boolean }>(({ theme, $selected }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color: $selected ? theme.colors.accent.onSoft : theme.colors.text.primary,
}));
