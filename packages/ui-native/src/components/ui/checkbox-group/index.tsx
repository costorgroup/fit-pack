import { Pressable } from 'react-native';
import {
  SDescription,
  SDot,
  SDotFill,
  SGroup,
  SLabel,
  SLegend,
  SOption,
  SOptions,
  SText,
} from '../radio-group/styles';
import type { TCheckboxGroupProps } from './types';

/** Selectable cards like `RadioGroup`, for choosing several of the options. */
export const CheckboxGroup = ({ legend, options, value, onToggle, hint }: TCheckboxGroupProps) => (
  <SGroup accessibilityLabel={legend}>
    <SLegend>{legend}</SLegend>
    <SOptions $cards>
      {options.map((option) => {
        const checked = value.includes(option.value);
        return (
          <Pressable
            key={option.value}
            disabled={option.disabled}
            onPress={() => onToggle(option.value, !checked)}
            accessibilityRole="checkbox"
            accessibilityLabel={option.label}
            accessibilityHint={option.description}
            accessibilityState={{ checked, disabled: !!option.disabled }}
            style={{ opacity: option.disabled ? 0.5 : 1 }}
          >
            {({ pressed }) => (
              <SOption $cards $checked={checked} $pressed={pressed}>
                <SDot $checked={checked} style={{ borderRadius: 6 }}>
                  {checked ? <SDotFill style={{ borderRadius: 3 }} /> : null}
                </SDot>
                <SText>
                  <SLabel $cards>{option.label}</SLabel>
                  {option.description ? <SDescription>{option.description}</SDescription> : null}
                </SText>
              </SOption>
            )}
          </Pressable>
        );
      })}
    </SOptions>
    {hint ? <SDescription accessibilityLiveRegion="polite">{hint}</SDescription> : null}
  </SGroup>
);
