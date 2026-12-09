import type { ReactNode } from 'react';

export type TScreenProps = {
  children: ReactNode;
  /** Pull-to-refresh handler; omit for static screens. */
  onRefresh?: () => void;
  refreshing?: boolean;
};
