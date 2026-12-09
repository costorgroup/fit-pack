'use client';

import { useId } from 'react';
import { SFieldset, SLegend, SOption, SRadio, STrack } from './styles';
import type { TSegmentedControlProps } from './types';

/** Pill switcher between a few mutually exclusive views or values (native radios inside). */
export const SegmentedControl = <TValue extends string>({
  legend,
  options,
  value,
  onChange,
  name,
  fullWidth = false,
  className,
}: TSegmentedControlProps<TValue>) => {
  const generated = useId();
  return (
    <SFieldset className={className}>
      <SLegend>{legend}</SLegend>
      <STrack $fullWidth={fullWidth}>
        {options.map((option) => (
          <SOption key={option.value}>
            <SRadio
              type="radio"
              name={name ?? generated}
              value={option.value}
              checked={value === option.value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </SOption>
        ))}
      </STrack>
    </SFieldset>
  );
};
