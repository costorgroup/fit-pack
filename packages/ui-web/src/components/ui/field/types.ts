import type { ReactNode } from 'react';

export type TFieldProps = {
  /** Id of the control the label points at. */
  controlId: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  /** Right side of the label row (e.g. a character counter). */
  aside?: ReactNode;
  /** Visually hide the label (it stays available to assistive technology). */
  hideLabel?: boolean;
  children: ReactNode;
};

export type TFieldIds = {
  hintId: string | undefined;
  errorId: string | undefined;
  describedBy: string | undefined;
};
