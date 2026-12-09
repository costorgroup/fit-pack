import { useTheme } from '@emotion/react';
import { Pressable } from 'react-native';
import { Glyph } from '../glyph';
import { SChip, SLabel } from './styles';
import type { TChipProps } from './types';

/** Pill for filters and tags; shows a check when selected (not color alone). */
export const Chip = ({ label, selected, onSelectedChange, onPress, ...props }: TChipProps) => {
  const theme = useTheme();
  const toggle = selected !== undefined;
  return (
    <Pressable
      {...props}
      accessibilityRole={toggle ? 'checkbox' : 'button'}
      accessibilityLabel={label}
      accessibilityState={toggle ? { checked: selected } : undefined}
      onPress={(event) => {
        onPress?.(event);
        if (toggle) onSelectedChange?.(!selected);
      }}
      hitSlop={4}
    >
      {({ pressed }) => (
        <SChip $selected={!!selected} $pressed={pressed}>
          {selected ? <Glyph name="check" color={theme.colors.accent.onSoft} size={16} /> : null}
          <SLabel $selected={!!selected}>{label}</SLabel>
        </SChip>
      )}
    </Pressable>
  );
};
