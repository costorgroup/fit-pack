import type { ReactNode } from 'react';

export type TConfirmDialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  pending?: boolean;
  /** Server error, shown inside the dialog. */
  error?: string | null;
  confirmDisabled?: boolean;
  /** `primary` for a positive, final action (e.g. "food handed over"); deletes stay `danger`. */
  confirmVariant?: 'danger' | 'primary';
  /** Extra choices, e.g. where the ingredients of a deleted category go. */
  children?: ReactNode;
};
