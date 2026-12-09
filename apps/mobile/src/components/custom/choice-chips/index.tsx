import { Chip } from '@fitpack/ui-native';
import { SChips, SEmpty, SGroup, SLegend } from './styles';
import type { TChoiceChipsProps } from './types';

/** Multi-select as toggle chips (allergens, excluded ingredients). */
export const ChoiceChips = ({
  legend,
  options,
  selected,
  onChange,
  emptyText,
}: TChoiceChipsProps) => (
  <SGroup accessibilityRole="none" accessibilityLabel={legend}>
    <SLegend>{legend}</SLegend>
    {options.length === 0 && emptyText ? (
      <SEmpty>{emptyText}</SEmpty>
    ) : (
      <SChips>
        {options.map((o) => (
          <Chip
            key={o.value}
            label={o.label}
            selected={selected.includes(o.value)}
            onSelectedChange={(on) =>
              onChange(on ? [...selected, o.value] : selected.filter((v) => v !== o.value))
            }
          />
        ))}
      </SChips>
    )}
  </SGroup>
);
