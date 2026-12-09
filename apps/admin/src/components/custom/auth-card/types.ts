import type { ReactNode } from 'react';

export type TAuthCardProps = {
  companyName: string;
  /** Shown as a pill after the name (e.g. "Admin"). */
  suffix?: string;
  children: ReactNode;
};
