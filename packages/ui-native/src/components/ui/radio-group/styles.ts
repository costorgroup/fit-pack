import styled from '@emotion/native';

export const SGroup = styled.View(({ theme }) => ({ gap: theme.spacingNumber[2] }));

export const SLegend = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.primary,
}));

export const SOptions = styled.View<{ $cards: boolean }>(({ theme, $cards }) => ({
  gap: $cards ? theme.spacingNumber[3] : 0,
}));

export const SOption = styled.View<{ $cards: boolean; $checked: boolean; $pressed: boolean }>(
  ({ theme, $cards, $checked, $pressed }) => ({
    flexDirection: 'row',
    alignItems: $cards ? 'flex-start' : 'center',
    gap: theme.spacingNumber[3],
    minHeight: theme.minTouchTarget,
    transform: [{ scale: $pressed && $cards ? 0.99 : 1 }],
    ...($cards
      ? {
          padding: theme.spacingNumber[4],
          borderRadius: theme.radii.mdNumber,
          borderWidth: 1.5,
          borderColor: $checked ? theme.colors.accent.strong : theme.colors.border.subtle,
          backgroundColor: $checked ? theme.colors.accent.soft : theme.colors.surface.primary,
          ...theme.nativeShadows.sm,
        }
      : {}),
  }),
);

export const SDot = styled.View<{ $checked: boolean }>(({ theme, $checked }) => ({
  width: 22,
  height: 22,
  borderRadius: 11,
  borderWidth: 1.5,
  alignItems: 'center',
  justifyContent: 'center',
  borderColor: $checked ? theme.colors.accent.strong : theme.colors.border.strong,
  backgroundColor: theme.colors.surface.primary,
}));

export const SDotFill = styled.View(({ theme }) => ({
  width: 10,
  height: 10,
  borderRadius: 5,
  backgroundColor: theme.colors.accent.strong,
}));

export const SText = styled.View({ flex: 1, gap: 2 });

export const SLabel = styled.Text<{ $cards: boolean }>(({ theme, $cards }) => ({
  ...($cards ? theme.typography.display.semibold : theme.typography.fonts.medium),
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));

export const SDescription = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));

export const SMeta = styled.Text(({ theme }) => ({
  ...theme.typography.numeric.medium,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));

export const SError = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.danger.text,
}));
