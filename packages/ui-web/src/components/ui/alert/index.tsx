'use client';

import { SAlert, SBody, SContent, SDot, STitle } from './styles';
import type { TAlertProps } from './types';

/** Status message. Errors and warnings are announced immediately; others politely. */
export const Alert = ({ tone = 'info', title, children, action }: TAlertProps) => (
  <SAlert $tone={tone} role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}>
    <SDot $tone={tone} aria-hidden="true" />
    <SContent>
      {title && <STitle $tone={tone}>{title}</STitle>}
      {children && <SBody>{children}</SBody>}
      {action}
    </SContent>
  </SAlert>
);
