'use client';

import { useId } from 'react';
import {
  SCardLabel,
  SDescription,
  SFieldset,
  SHint,
  SInput,
  SLegend,
  SOption,
  SOptions,
  SText,
} from '../radio-group/styles';
import { SMark } from './styles';
import type { TCheckboxGroupProps } from './types';

/** Selectable cards like `RadioGroup`, for choosing several of the options. */
export const CheckboxGroup = ({ legend, options, value, onToggle, hint }: TCheckboxGroupProps) => {
  const hintId = useId();
  return (
    <SFieldset aria-describedby={hint ? hintId : undefined}>
      <SLegend $hidden={false}>{legend}</SLegend>
      <SOptions $cards>
        {options.map((option) => (
          <SOption key={option.value} $cards $disabled={!!option.disabled}>
            <SInput
              type="checkbox"
              value={option.value}
              checked={value.includes(option.value)}
              disabled={option.disabled}
              onChange={(event) => onToggle(option.value, event.target.checked)}
            />
            <SMark $cards aria-hidden="true" />
            <SText>
              <SCardLabel>{option.label}</SCardLabel>
              {option.description && <SDescription>{option.description}</SDescription>}
            </SText>
          </SOption>
        ))}
      </SOptions>
      {hint && (
        <SHint id={hintId} aria-live="polite">
          {hint}
        </SHint>
      )}
    </SFieldset>
  );
};
