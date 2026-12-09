'use client';

import { useId, useState } from 'react';
import {
  SCardLabel,
  SDescription,
  SDot,
  SError,
  SFieldset,
  SHint,
  SInput,
  SLegend,
  SMeta,
  SOption,
  SOptions,
  SText,
} from './styles';
import type { TRadioGroupProps } from './types';

/** Native radio group (arrow keys move the selection) in a list or selectable-card layout. */
export const RadioGroup = ({
  legend,
  name,
  options,
  value,
  defaultValue,
  onChange,
  variant = 'list',
  hint,
  error,
  hideLegend = false,
}: TRadioGroupProps) => {
  const generated = useId();
  const groupName = name ?? generated;
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const selected = value ?? uncontrolled;
  const cards = variant === 'cards';
  const errorId = error ? `${groupName}-error` : undefined;
  const hintId = hint ? `${groupName}-hint` : undefined;

  return (
    <SFieldset
      aria-invalid={error ? true : undefined}
      aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
    >
      <SLegend $hidden={hideLegend}>{legend}</SLegend>
      <SOptions $cards={cards}>
        {options.map((option) => (
          <SOption key={option.value} $cards={cards} $disabled={!!option.disabled}>
            <SInput
              type="radio"
              name={groupName}
              value={option.value}
              checked={selected === option.value}
              disabled={option.disabled}
              onChange={() => {
                setUncontrolled(option.value);
                onChange?.(option.value);
              }}
            />
            <SDot $cards={cards} aria-hidden="true" />
            <SText>
              {cards ? <SCardLabel>{option.label}</SCardLabel> : option.label}
              {option.description && <SDescription>{option.description}</SDescription>}
            </SText>
            {option.meta && <SMeta>{option.meta}</SMeta>}
          </SOption>
        ))}
      </SOptions>
      {hint && <SHint id={hintId}>{hint}</SHint>}
      {error && (
        <SError id={errorId} role="alert">
          {error}
        </SError>
      )}
    </SFieldset>
  );
};
