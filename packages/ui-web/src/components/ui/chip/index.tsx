'use client';

import { SCheck, SChip } from './styles';
import type { TChipProps } from './types';

/** Compact pill for filters and tags; shows a check when selected (not color alone). */
export const Chip = ({
  selected,
  onSelectedChange,
  icon,
  children,
  onClick,
  type = 'button',
  ...props
}: TChipProps) => {
  const toggle = selected !== undefined;
  return (
    <SChip
      {...props}
      type={type}
      $selected={!!selected}
      aria-pressed={toggle ? selected : undefined}
      onClick={(event) => {
        onClick?.(event);
        if (toggle) onSelectedChange?.(!selected);
      }}
    >
      {selected ? (
        <SCheck viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" />
        </SCheck>
      ) : (
        icon
      )}
      {children}
    </SChip>
  );
};

Chip.displayName = 'Chip';
