'use client';

import { forwardRef, useId, useState } from 'react';
import { Field, fieldIds } from '../field';
import { STextarea } from './styles';
import type { TTextareaProps } from './types';

export const Textarea = forwardRef<HTMLTextAreaElement, TTextareaProps>(
  ({ label, id, hint, error, showCount = true, maxLength, onChange, ...props }, ref) => {
    const generatedId = useId();
    const textareaId = id ?? generatedId;
    const { describedBy } = fieldIds(textareaId, hint, error);
    const initial = String(props.value ?? props.defaultValue ?? '').length;
    const [length, setLength] = useState(initial);
    const count = props.value !== undefined ? String(props.value).length : length;

    return (
      <Field
        controlId={textareaId}
        label={label}
        hint={hint}
        error={error}
        aside={showCount && maxLength ? `${count}/${maxLength}` : undefined}
      >
        <STextarea
          {...props}
          ref={ref}
          id={textareaId}
          maxLength={maxLength}
          $invalid={!!error}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            setLength(event.target.value.length);
            onChange?.(event);
          }}
        />
      </Field>
    );
  },
);

Textarea.displayName = 'Textarea';
