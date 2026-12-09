import { useState } from 'react';
import { IconButton } from '../icon-button';
import { Input } from '../input';
import type { TPasswordInputProps } from './types';

/** Password field with a show/hide toggle; hidden by default. */
export const PasswordInput = ({
  showLabel = 'Prikaži lozinku',
  hidePasswordLabel = 'Sakrij lozinku',
  ...props
}: TPasswordInputProps) => {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!visible}
      endAdornment={
        <IconButton
          label={visible ? hidePasswordLabel : showLabel}
          icon={visible ? 'eyeOff' : 'eye'}
          variant="ghost"
          size="sm"
          accessibilityState={{ selected: visible }}
          onPress={() => setVisible((v) => !v)}
        />
      }
    />
  );
};
