import type { ReactNode } from 'react';

export type TAlertTone = 'info' | 'success' | 'warning' | 'danger';

export type TAlertProps = {
  tone?: TAlertTone;
  title?: string;
  message?: string;
  action?: ReactNode;
};
