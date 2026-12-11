'use client';

import {
  type ClipboardEvent,
  type KeyboardEvent,
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Field, fieldIds } from '../field';
import { SBox, SDash, SRow } from './styles';
import type { TPinInputProps } from './types';

const toSlots = (value: string, length: number) =>
  Array.from({ length }, (_, i) => (/\d/.test(value[i] ?? '') ? value[i]! : ''));

/**
 * One box per digit, like the PIN fields of Chakra UI or banking apps: typing moves to the next
 * box, Backspace clears the box (or the previous one when it is empty), arrows move, and a pasted
 * or autofilled code ("123456", "123 456", "123-456") fills every box.
 */
export const PinInput = ({
  label,
  value,
  onChange,
  onComplete,
  length = 6,
  groupSize = 3,
  id,
  hint,
  error,
  hideLabel,
  disabled,
  autoFocus,
}: TPinInputProps) => {
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const firstId = `${baseId}-0`;
  const { describedBy } = fieldIds(firstId, hint, error);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const [slots, setSlots] = useState(() => toSlots(value, length));
  const [seenValue, setSeenValue] = useState(value);

  // Follow changes made by the parent (e.g. clearing the code after a wrong attempt). Adjusted
  // during render, as React recommends, instead of in an effect.
  if (value !== seenValue) {
    setSeenValue(value);
    if (slots.join('') !== value) setSlots(toSlots(value, length));
  }

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  const focus = (index: number) => {
    const box = refs.current[Math.max(0, Math.min(length - 1, index))];
    box?.focus();
    box?.select();
  };

  const commit = (next: string[], focusIndex?: number) => {
    setSlots(next);
    const joined = next.join('');
    onChange(joined);
    if (focusIndex !== undefined) focus(focusIndex);
    if (next.every(Boolean)) onComplete?.(joined);
  };

  /** Digits from a paste or autofill; a full code always starts at the first box. */
  const fill = (start: number, text: string) => {
    const digits = text.replace(/\D/g, '').split('');
    if (digits.length === 0) return;
    const from = digits.length >= length ? 0 : start;
    const next = [...slots];
    digits.slice(0, length - from).forEach((digit, i) => {
      next[from + i] = digit;
    });
    commit(next, Math.min(from + digits.length, length - 1));
  };

  const setDigit = (index: number, digit: string) => {
    const next = [...slots];
    next[index] = digit;
    commit(next, index + 1);
  };

  const onKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    const { key } = event;
    if (/^\d$/.test(key)) {
      event.preventDefault();
      setDigit(index, key);
    } else if (key === 'Backspace') {
      event.preventDefault();
      const next = [...slots];
      if (next[index]) {
        next[index] = '';
        commit(next, index);
      } else if (index > 0) {
        next[index - 1] = '';
        commit(next, index - 1);
      }
    } else if (key === 'Delete') {
      event.preventDefault();
      const next = [...slots];
      next[index] = '';
      commit(next, index);
    } else if (key === 'ArrowLeft') {
      event.preventDefault();
      focus(index - 1);
    } else if (key === 'ArrowRight') {
      event.preventDefault();
      focus(index + 1);
    } else if (key === 'Home') {
      event.preventDefault();
      focus(0);
    } else if (key === 'End') {
      event.preventDefault();
      focus(length - 1);
    }
  };

  /** Soft keyboards that send no key name, and the phone's one-time-code autofill. */
  const onInput = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 0) return;
    if (digits.length === 1) setDigit(index, digits);
    else if (digits.length === 2 && slots[index]) {
      // Typed next to an existing digit instead of over it: keep the new one.
      setDigit(index, digits.startsWith(slots[index]!) ? digits[1]! : digits[0]!);
    } else fill(index, digits);
  };

  const onPaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    fill(index, event.clipboardData.getData('text'));
  };

  return (
    <Field controlId={firstId} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <SRow role="group" aria-label={label}>
        {slots.map((digit, index) => (
          <Fragment key={index}>
            {groupSize > 0 && index > 0 && index % groupSize === 0 && (
              <SDash aria-hidden="true">–</SDash>
            )}
            <SBox
              ref={(el) => {
                refs.current[index] = el;
              }}
              id={`${baseId}-${index}`}
              $invalid={!!error}
              value={digit}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              aria-label={`${label}: cifra ${index + 1} od ${length}`}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy}
              disabled={disabled}
              onKeyDown={(e) => onKeyDown(index, e)}
              onChange={(e) => onInput(index, e.target.value)}
              onPaste={(e) => onPaste(index, e)}
              onFocus={(e) => e.target.select()}
            />
          </Fragment>
        ))}
      </SRow>
    </Field>
  );
};
