'use client';

import { forwardRef, useId, useState } from 'react';
import { Field, fieldIds } from '../field';
import { SChevron, SSelect, SWrap } from './styles';
import type { TSelectProps } from './types';

export const Select = forwardRef<HTMLSelectElement, TSelectProps>(
  ({ label, id, hint, error, hideLabel, options, placeholder, onChange, ...props }, ref) => {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const { describedBy } = fieldIds(selectId, hint, error);
    const [uncontrolled, setUncontrolled] = useState(String(props.defaultValue ?? ''));
    const current = props.value !== undefined ? String(props.value) : uncontrolled;

    return (
      <Field controlId={selectId} label={label} hint={hint} error={error} hideLabel={hideLabel}>
        <SWrap>
          <SSelect
            {...props}
            ref={ref}
            id={selectId}
            defaultValue={props.value === undefined ? (props.defaultValue ?? '') : undefined}
            $invalid={!!error}
            $placeholder={!!placeholder && current === ''}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(event) => {
              setUncontrolled(event.target.value);
              onChange?.(event);
            }}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </SSelect>
          <SChevron viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </SChevron>
        </SWrap>
      </Field>
    );
  },
);

Select.displayName = 'Select';
