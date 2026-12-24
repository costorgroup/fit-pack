import type { TModalSize } from '@fitpack/ui-web';
import type { ReactNode } from 'react';

export type TFormModalProps = {
  title: ReactNode;
  description?: ReactNode;
  size?: TModalSize;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel?: string;
  submitting?: boolean;
  submitDisabled?: boolean;
  /** Failed save (or delete); shown above the fields. */
  error?: unknown;
  /** Further buttons on the left, e.g. "Obriši". */
  secondary?: ReactNode;
  children: ReactNode;
};
