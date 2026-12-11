'use client';

import { SAside, SError, SField, SHint, SLabel, SLabelRow } from './styles';
import type { TFieldIds, TFieldProps } from './types';

/** Hint/error ids and the matching `aria-describedby` for a control. */
export const fieldIds = (controlId: string, hint: unknown, error: unknown): TFieldIds => {
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  return { hintId, errorId, describedBy: [hintId, errorId].filter(Boolean).join(' ') || undefined };
};

/** Label + control + hint + error layout shared by every form control. */
export const Field = ({
  controlId,
  label,
  hint,
  error,
  aside,
  hideLabel = false,
  children,
}: TFieldProps) => {
  const { hintId, errorId } = fieldIds(controlId, hint, error);
  return (
    // `data-field` lets a row align its buttons with the control instead of the label.
    <SField data-field="">
      <SLabelRow>
        <SLabel htmlFor={controlId} $hidden={hideLabel}>
          {label}
        </SLabel>
        {aside && <SAside>{aside}</SAside>}
      </SLabelRow>
      {children}
      {hint && <SHint id={hintId}>{hint}</SHint>}
      {error && (
        <SError id={errorId} role="alert">
          {error}
        </SError>
      )}
    </SField>
  );
};
