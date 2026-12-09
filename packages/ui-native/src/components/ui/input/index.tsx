import { useTheme } from '@emotion/react';
import { useState } from 'react';
import { Field } from '../field';
import { SAdornmentText, SBox, STextInput } from './styles';
import type { TInputProps } from './types';

const renderAdornment = (node: TInputProps['startAdornment']) =>
  typeof node === 'string' ? <SAdornmentText>{node}</SAdornmentText> : node;

export const Input = ({
  label,
  hint,
  error,
  aside,
  startAdornment,
  endAdornment,
  onFocus,
  onBlur,
  multiline,
  ...props
}: TInputProps) => {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <Field label={label} hint={hint} error={error} aside={aside}>
      <SBox $invalid={!!error} $focused={focused} $multiline={!!multiline}>
        {renderAdornment(startAdornment)}
        <STextInput
          {...props}
          multiline={multiline}
          $multiline={!!multiline}
          placeholderTextColor={theme.colors.text.muted}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
        {renderAdornment(endAdornment)}
      </SBox>
    </Field>
  );
};

Input.displayName = 'Input';
