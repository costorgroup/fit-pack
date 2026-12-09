import styled from '@emotion/native';
import type { Theme } from '@emotion/react';

export const SField = styled.View(({ theme }) => ({
  gap: theme.spacingNumber[2],
  alignSelf: 'stretch',
}));

export const SLabelRow = styled.View({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'baseline',
});

export const SLabel = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.primary,
}));

export const SAside = styled.Text(({ theme }) => ({
  ...theme.typography.numeric.regular,
  fontSize: theme.typography.sizesNumber.xs,
  color: theme.colors.text.muted,
}));

export const SHint = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));

export const SError = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.danger.text,
}));

/** Box shared by text-like controls (input, textarea, select trigger). */
export const controlBox = (theme: Theme, invalid: boolean, focused: boolean) => ({
  minHeight: 52,
  borderRadius: theme.radii.mdNumber,
  borderWidth: focused ? 2 : 1,
  borderColor: invalid
    ? theme.colors.danger.text
    : focused
      ? theme.colors.accent.focusRing
      : theme.colors.border.strong,
  backgroundColor: theme.colors.surface.primary,
});
