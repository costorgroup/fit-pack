import { useTheme } from '@emotion/react';
import { Pressable } from 'react-native';
import { buttonColors, SButtonBody } from '../button/styles';
import { Glyph } from '../glyph';
import type { TIconButtonProps } from './types';

/** Round icon-only button (min 44×44 touch target). */
export const IconButton = ({
  label,
  icon,
  variant = 'secondary',
  size = 'md',
  disabled,
  ...props
}: TIconButtonProps) => {
  const theme = useTheme();
  return (
    <Pressable
      {...props}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={4}
    >
      {({ pressed }) => (
        <SButtonBody
          $variant={variant}
          $size={size}
          $pressed={pressed}
          $disabled={!!disabled}
          $fullWidth={false}
          $round
        >
          <Glyph
            name={icon}
            color={buttonColors(theme, variant).fg}
            size={size === 'sm' ? 18 : 22}
          />
        </SButtonBody>
      )}
    </Pressable>
  );
};
