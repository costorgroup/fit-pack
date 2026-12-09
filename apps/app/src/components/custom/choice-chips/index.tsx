'use client';

import { Chip } from '@fitpack/ui-web';
import { SChips, SEmpty, SFieldset, SLegend } from './styles';
import type { TChoiceChipsProps } from './types';

/** Multi-select as toggle chips (allergens, excluded ingredients). */
export const ChoiceChips = ({
  legend,
  options,
  selected,
  onChange,
  emptyText,
  hideLegend = false,
}: TChoiceChipsProps) => (
  <SFieldset>
    <SLegend $hidden={hideLegend}>{legend}</SLegend>
    {options.length === 0 && emptyText ? (
      <SEmpty>{emptyText}</SEmpty>
    ) : (
      <SChips>
        {options.map((o) => (
          <Chip
            key={o.value}
            type="button"
            selected={selected.includes(o.value)}
            onSelectedChange={(on) =>
              onChange(on ? [...selected, o.value] : selected.filter((v) => v !== o.value))
            }
          >
            {o.label}
          </Chip>
        ))}
      </SChips>
    )}
  </SFieldset>
);
