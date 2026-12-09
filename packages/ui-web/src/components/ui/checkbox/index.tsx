'use client';

import { forwardRef, useId } from 'react';
import { SBox, SError, SField, SInput, SLabel } from './styles';
import type { TCheckboxProps } from './types';

export const Checkbox = forwardRef<HTMLInputElement, TCheckboxProps>(
  ({ label, id, error, ...props }, ref) => {
    const generated = useId();
    const inputId = id ?? generated;
    const errorId = error ? `${inputId}-error` : undefined;
    return (
      <SField>
        <SLabel htmlFor={inputId}>
          <SInput
            {...props}
            ref={ref}
            id={inputId}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
          />
          <SBox $invalid={!!error} aria-hidden="true">
            <svg viewBox="0 0 16 16" fill="none">
              <path
                d="M3.5 8.5l3 3 6-7"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </SBox>
          <span>{label}</span>
        </SLabel>
        {error && (
          <SError id={errorId} role="alert">
            {error}
          </SError>
        )}
      </SField>
    );
  },
);

Checkbox.displayName = 'Checkbox';
