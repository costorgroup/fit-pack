'use client';

import { forwardRef, useId } from 'react';
import { Field, fieldIds } from '../field';
import { SAdornment, SGroup, SInput } from './styles';
import type { TInputProps } from './types';

export const Input = forwardRef<HTMLInputElement, TInputProps>(
  (
    { label, id, hint, error, hideLabel, startAdornment, endAdornment, disabled, ...props },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const { describedBy } = fieldIds(inputId, hint, error);

    return (
      <Field controlId={inputId} label={label} hint={hint} error={error} hideLabel={hideLabel}>
        <SGroup $invalid={!!error} $disabled={!!disabled}>
          {startAdornment && <SAdornment>{startAdornment}</SAdornment>}
          <SInput
            {...props}
            ref={ref}
            id={inputId}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
          />
          {endAdornment && <SAdornment>{endAdornment}</SAdornment>}
        </SGroup>
      </Field>
    );
  },
);

Input.displayName = 'Input';
