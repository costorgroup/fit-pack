import styled from '@emotion/native';
import type { Theme } from '@emotion/react';
import type { TButtonSize, TButtonVariant } from './types';

type TButtonColors = { bg: string; pressed: string; fg: string; border: string; glow: boolean };

export const buttonColors = (theme: Theme, variant: TButtonVariant): TButtonColors => {
  switch (variant) {
    case 'primary':
      return {
        bg: theme.colors.accent.solid,
        pressed: theme.colors.accent.hover,
        fg: theme.colors.accent.onSolid,
        border: theme.colors.accent.solid,
        glow: true,
      };
    case 'danger':
      return {
        bg: theme.colors.danger.solid,
        pressed: theme.colors.danger.solid,
        fg: theme.colors.danger.onSolid,
        border: theme.colors.danger.solid,
        glow: true,
      };
    case 'danger-soft':
      return {
        bg: theme.colors.danger.soft,
        pressed: theme.colors.danger.soft,
        fg: theme.colors.danger.text,
        border: theme.colors.danger.soft,
        glow: false,
      };
    case 'secondary':
      return {
        bg: theme.colors.surface.secondary,
        pressed: theme.colors.border.subtle,
        fg: theme.colors.text.primary,
        border: theme.colors.surface.secondary,
        glow: false,
      };
    case 'outline':
      return {
        bg: theme.colors.surface.primary,
        pressed: theme.colors.surface.secondary,
        fg: theme.colors.text.primary,
        border: theme.colors.border.strong,
        glow: false,
      };
    case 'ghost':
      return {
        bg: 'transparent',
        pressed: theme.colors.accent.soft,
        fg: theme.colors.accent.text,
        border: 'transparent',
        glow: false,
      };
  }
};

export const BUTTON_HEIGHT: Record<TButtonSize, number> = { sm: 40, md: 52, lg: 58 };
const PADDING: Record<TButtonSize, number> = { sm: 16, md: 24, lg: 30 };
const FONT: Record<TButtonSize, number> = { sm: 14, md: 16, lg: 17 };

type TContainerProps = {
  $variant: TButtonVariant;
  $size: TButtonSize;
  $pressed: boolean;
  $disabled: boolean;
  $fullWidth: boolean;
  $round?: boolean;
};

/** Plain View container: Pressable's function-style `style` is applied in index.tsx. */
export const SButtonBody = styled.View<TContainerProps>(
  ({ theme, $variant, $size, $pressed, $disabled, $fullWidth, $round }) => {
    const colors = buttonColors(theme, $variant);
    const height = Math.max(BUTTON_HEIGHT[$size], $round ? 44 : 0);
    return {
      minHeight: height,
      width: $round ? height : undefined,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: $fullWidth ? 'stretch' : 'flex-start',
      gap: theme.spacingNumber[2],
      paddingHorizontal: $round ? 0 : PADDING[$size],
      borderRadius: theme.radii.fullNumber,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: $pressed ? colors.pressed : colors.bg,
      opacity: $disabled ? 0.5 : 1,
      transform: [{ scale: $pressed ? 0.97 : 1 }],
      ...(colors.glow && !$disabled
        ? {
            shadowColor: colors.bg,
            shadowOpacity: 0.4,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: 4,
          }
        : {}),
    };
  },
);

export const SButtonText = styled.Text<{ $variant: TButtonVariant; $size: TButtonSize }>(
  ({ theme, $variant, $size }) => ({
    ...theme.typography.display.semibold,
    fontSize: FONT[$size],
    color: buttonColors(theme, $variant).fg,
  }),
);
