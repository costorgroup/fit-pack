import type { ReactNode } from 'react';

export type TAlertTone = 'info' | 'success' | 'warning' | 'danger';

export type TAlertProps = {
  tone?: TAlertTone;
  title?: string;
  children?: ReactNode;
  /** Optional action area (e.g. a button) shown under the message. */
  action?: ReactNode;
  /** Shows a close button on the right. */
  onClose?: () => void;
  closeLabel?: string;
};
