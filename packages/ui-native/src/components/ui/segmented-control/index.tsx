import { Pressable } from 'react-native';
import { SLabel, SSegment, STrack } from './styles';
import type { TSegmentedControlProps } from './types';

export const SegmentedControl = <TValue extends string>({
  legend,
  options,
  value,
  onChange,
  fullWidth = false,
}: TSegmentedControlProps<TValue>) => (
  <STrack $fullWidth={fullWidth} accessibilityRole="radiogroup" accessibilityLabel={legend}>
    {options.map((option) => {
      const selected = option.value === value;
      return (
        <Pressable
          key={option.value}
          style={{ flex: fullWidth ? 1 : undefined }}
          onPress={() => onChange(option.value)}
          accessibilityRole="radio"
          accessibilityLabel={option.label}
          accessibilityState={{ checked: selected }}
        >
          <SSegment $selected={selected}>
            <SLabel $selected={selected}>{option.label}</SLabel>
          </SSegment>
        </Pressable>
      );
    })}
  </STrack>
);
