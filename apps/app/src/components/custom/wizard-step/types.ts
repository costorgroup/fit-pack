import type { FormEvent, ReactNode } from 'react';
import type { TIllustrationName } from '@fitpack/ui-web';

export type TWizardStepProps = {
  /** Changes per screen; the content animates in when it does. */
  screenKey: string;
  eyebrow?: string;
  title: string;
  hint?: ReactNode;
  illustration?: TIllustrationName;
  /** Form-level error from the API. */
  error?: string | null;
  children?: ReactNode;
  submitLabel?: string;
  submitting?: boolean;
  submitDisabled?: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  /** Omitted on the very first screen. */
  onBack?: () => void;
  /** Extra actions in the bottom bar, before the main button. */
  secondary?: ReactNode;
  /** Hint that the screen goes on below the bottom bar; off where nothing there is a choice. */
  moreHint?: boolean;
  /** Wider content for tile grids. */
  wide?: boolean;
};
