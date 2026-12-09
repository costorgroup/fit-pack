import type { ReactNode } from 'react';

export type TWizardStepProps = {
  /** Changes per screen; the content fades in when it does. */
  screenKey: string;
  eyebrow?: string;
  title: string;
  hint?: string;
  /** Picture key (`@fitpack/theme` illustrations). */
  illustration?: string;
  error?: string | null;
  children?: ReactNode;
  submitLabel?: string;
  submitting?: boolean;
  submitDisabled?: boolean;
  onSubmit: () => void;
  /** Omitted on the very first screen. */
  onBack?: () => void;
  /** Extra action above the main button (e.g. "Na početnu"). */
  secondary?: ReactNode;
};
