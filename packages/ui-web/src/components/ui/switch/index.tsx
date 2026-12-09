'use client';

import { forwardRef, useId } from 'react';
import { SDescription, SInput, SLabel, SText, STrack } from './styles';
import type { TSwitchProps } from './types';

/** On/off setting that applies immediately (use Checkbox inside forms that are submitted). */
export const Switch = forwardRef<HTMLInputElement, TSwitchProps>(
  ({ label, description, id, ...props }, ref) => {
    const generated = useId();
    const inputId = id ?? generated;
    const labelId = `${inputId}-label`;
    const descriptionId = description ? `${inputId}-description` : undefined;
    return (
      <SLabel htmlFor={inputId}>
        <SText>
          <span id={labelId}>{label}</span>
          {description && <SDescription id={descriptionId}>{description}</SDescription>}
        </SText>
        <SInput
          {...props}
          ref={ref}
          id={inputId}
          type="checkbox"
          role="switch"
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
        />
        <STrack aria-hidden="true" />
      </SLabel>
    );
  },
);

Switch.displayName = 'Switch';
