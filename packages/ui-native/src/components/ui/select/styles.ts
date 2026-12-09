import styled from '@emotion/native';
import { controlBox } from '../field/styles';

export const STrigger = styled.View<{ $invalid: boolean; $pressed: boolean; $disabled: boolean }>(
  ({ theme, $invalid, $pressed, $disabled }) => ({
    ...controlBox(theme, $invalid, false),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacingNumber[4],
    backgroundColor: $disabled
      ? theme.colors.surface.secondary
      : $pressed
        ? theme.colors.surface.secondary
        : theme.colors.surface.primary,
  }),
);

export const SValue = styled.Text<{ $placeholder: boolean }>(({ theme, $placeholder }) => ({
  ...($placeholder ? theme.typography.fonts.regular : theme.typography.fonts.medium),
  flex: 1,
  fontSize: theme.typography.sizesNumber.md,
  color: $placeholder ? theme.colors.text.muted : theme.colors.text.primary,
}));

export const SBackdrop = styled.Pressable(({ theme }) => ({
  flex: 1,
  justifyContent: 'flex-end',
  backgroundColor: `${theme.colors.overlay}66`,
}));

/** Bottom sheet: the largest radius (parent container) on its top corners. */
export const SSheet = styled.View(({ theme }) => ({
  maxHeight: '75%',
  paddingTop: theme.spacingNumber[2],
  paddingBottom: theme.spacingNumber[8],
  borderTopLeftRadius: theme.radii.xlNumber,
  borderTopRightRadius: theme.radii.xlNumber,
  backgroundColor: theme.colors.surface.elevated,
  ...theme.nativeShadows.lg,
}));

export const SHandle = styled.View(({ theme }) => ({
  alignSelf: 'center',
  width: 40,
  height: 5,
  marginBottom: theme.spacingNumber[3],
  borderRadius: theme.radii.fullNumber,
  backgroundColor: theme.colors.border.strong,
}));

export const SSheetTitle = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.lg,
  color: theme.colors.text.primary,
  paddingHorizontal: theme.spacingNumber[6],
  paddingBottom: theme.spacingNumber[2],
}));

export const SOption = styled.View<{ $selected: boolean; $pressed: boolean; $disabled: boolean }>(
  ({ theme, $selected, $pressed, $disabled }) => ({
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    marginHorizontal: theme.spacingNumber[3],
    paddingHorizontal: theme.spacingNumber[3],
    borderRadius: theme.radii.smNumber,
    backgroundColor: $selected
      ? theme.colors.accent.soft
      : $pressed
        ? theme.colors.surface.secondary
        : 'transparent',
    opacity: $disabled ? 0.45 : 1,
  }),
);

export const SOptionText = styled.Text<{ $selected: boolean }>(({ theme, $selected }) => ({
  ...($selected ? theme.typography.fonts.bold : theme.typography.fonts.medium),
  fontSize: theme.typography.sizesNumber.md,
  color: $selected ? theme.colors.accent.onSoft : theme.colors.text.primary,
}));
