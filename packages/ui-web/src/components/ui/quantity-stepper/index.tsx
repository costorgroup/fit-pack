'use client';

import { SGroup, SStep, SValue } from './styles';
import type { TQuantityStepperProps } from './types';

/** − value + control for small whole quantities (portions, items). Value is announced politely. */
export const QuantityStepper = ({
  label,
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  unit,
  decreaseLabel = 'Smanji',
  increaseLabel = 'Povećaj',
  disabled = false,
}: TQuantityStepperProps) => (
  <SGroup role="group" aria-label={label}>
    <SStep
      type="button"
      aria-label={`${decreaseLabel}: ${label}`}
      disabled={disabled || value - step < min}
      onClick={() => onChange(Math.max(min, value - step))}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 12h12" />
      </svg>
    </SStep>
    <SValue aria-live="polite">
      {value}
      {unit && <small>{unit}</small>}
    </SValue>
    <SStep
      type="button"
      aria-label={`${increaseLabel}: ${label}`}
      disabled={disabled || value + step > max}
      onClick={() => onChange(Math.min(max, value + step))}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 6v12M6 12h12" />
      </svg>
    </SStep>
  </SGroup>
);
