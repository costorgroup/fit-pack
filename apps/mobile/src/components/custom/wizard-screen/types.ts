import type { ReactNode } from 'react';

export type TWizardScreenProps = {
  step: number;
  title: string;
  lead?: string;
  error?: string | null;
  loading?: boolean;
  submitLabel?: string;
  submitting?: boolean;
  submitDisabled?: boolean;
  onSubmit: () => void;
  children?: ReactNode;
  /** Extra content under the submit button (e.g. support link). */
  footer?: ReactNode;
};
