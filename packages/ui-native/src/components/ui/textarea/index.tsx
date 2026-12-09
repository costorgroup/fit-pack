import { useState } from 'react';
import { Input } from '../input';
import type { TTextareaProps } from './types';

/** Multi-line text with an optional "used/max" counter. */
export const Textarea = ({
  showCount = true,
  maxLength,
  onChangeText,
  ...props
}: TTextareaProps) => {
  const [length, setLength] = useState(String(props.value ?? props.defaultValue ?? '').length);
  const count = props.value !== undefined ? String(props.value).length : length;
  return (
    <Input
      {...props}
      multiline
      maxLength={maxLength}
      aside={showCount && maxLength ? `${count}/${maxLength}` : undefined}
      onChangeText={(text) => {
        setLength(text.length);
        onChangeText?.(text);
      }}
    />
  );
};
