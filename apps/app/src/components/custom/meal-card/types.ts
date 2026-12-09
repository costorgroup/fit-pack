import type { TMenuOption } from '@fitpack/api-client';

export type TMealCardProps = {
  option: TMenuOption;
  /** Compact list row for options that are not offered to this customer. */
  compact?: boolean;
};
