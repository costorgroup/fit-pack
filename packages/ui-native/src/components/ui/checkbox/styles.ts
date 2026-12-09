import styled from '@emotion/native';

export const SRow = styled.Pressable(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacingNumber[3],
  minHeight: theme.minTouchTarget,
}));

export const SBox = styled.View<{ $checked: boolean; $invalid: boolean }>(
  ({ theme, $checked, $invalid }) => ({
    width: 24,
    height: 24,
    borderRadius: theme.radii.xsNumber,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: $invalid
      ? theme.colors.danger.text
      : $checked
        ? theme.colors.accent.solid
        : theme.colors.border.strong,
    backgroundColor: $checked ? theme.colors.accent.solid : 'transparent',
  }),
);

export const SMark = styled.Text(({ theme }) => ({
  color: theme.colors.accent.onSolid,
  ...theme.typography.fonts.bold,
}));

export const SLabel = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  flex: 1,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.primary,
}));

export const SError = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.danger.text,
}));
