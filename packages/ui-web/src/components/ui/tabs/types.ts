import type { ReactNode } from 'react';

export type TTab<TValue extends string> = {
  value: TValue;
  label: ReactNode;
  /** Small count or marker after the label (e.g. "3"). */
  badge?: ReactNode;
  panel: ReactNode;
};

export type TTabsProps<TValue extends string> = {
  /** Accessible name of the tab list. */
  label: string;
  tabs: readonly TTab<TValue>[];
  value: TValue;
  onChange: (value: TValue) => void;
  /** Keeps the panel height steady while switching (px). */
  minPanelHeight?: number;
};
