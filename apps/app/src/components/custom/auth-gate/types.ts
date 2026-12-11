import type { ReactNode } from 'react';

export type TAuthGateProps = {
  /** Shown on the loading screen while the session is checked. */
  companyName: string;
  children: ReactNode;
};
