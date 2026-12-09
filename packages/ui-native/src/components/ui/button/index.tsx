import { useTheme } from '@emotion/react';
import { ActivityIndicator, Pressable } from 'react-native';
import { buttonColors, SButtonBody, SButtonText } from './styles';
import type { TButtonProps } from './types';

export const Button = ({
  label,
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  startIcon,
  endIcon,
  ...props
}: TButtonProps) => {
  const theme = useTheme();
  const isDisabled = !!(disabled || loading);

  return (
    <Pressable
      {...props}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={{ alignSelf: fullWidth ? 'stretch' : 'flex-start' }}
    >
      {({ pressed }) => (
        <SButtonBody
          $variant={variant}
          $size={size}
          $pressed={pressed}
          $disabled={isDisabled}
          $fullWidth={fullWidth}
        >
          {loading ? (
            <ActivityIndicator color={buttonColors(theme, variant).fg} />
          ) : (
            <>
              {startIcon}
              <SButtonText $variant={variant} $size={size}>
                {label}
              </SButtonText>
              {endIcon}
            </>
          )}
        </SButtonBody>
      )}
    </Pressable>
  );
};

Button.displayName = 'Button';
