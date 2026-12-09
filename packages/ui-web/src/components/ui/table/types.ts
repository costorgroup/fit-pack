import type { ReactNode, TableHTMLAttributes } from 'react';

export type TTableProps = TableHTMLAttributes<HTMLTableElement> & {
  /** Accessible caption; visually hidden unless `showCaption`. */
  caption: string;
  showCaption?: boolean;
  children: ReactNode;
};
