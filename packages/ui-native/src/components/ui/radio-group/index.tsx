import { Pressable } from 'react-native';
import {
  SDescription,
  SDot,
  SDotFill,
  SError,
  SGroup,
  SLabel,
  SLegend,
  SMeta,
  SOption,
  SOptions,
  SText,
} from './styles';
import type { TRadioGroupProps } from './types';

export const RadioGroup = ({
  legend,
  options,
  value,
  onChange,
  variant = 'list',
  error,
}: TRadioGroupProps) => {
  const cards = variant === 'cards';
  return (
    <SGroup accessibilityRole="radiogroup" accessibilityLabel={legend}>
      <SLegend accessibilityElementsHidden importantForAccessibility="no">
        {legend}
      </SLegend>
      <SOptions $cards={cards}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <Pressable
              key={option.value}
              disabled={option.disabled}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={[option.label, option.meta].filter(Boolean).join(', ')}
              accessibilityHint={option.description}
              accessibilityState={{ checked, disabled: !!option.disabled }}
              style={{ opacity: option.disabled ? 0.5 : 1 }}
            >
              {({ pressed }) => (
                <SOption $cards={cards} $checked={checked} $pressed={pressed}>
                  <SDot $checked={checked}>{checked ? <SDotFill /> : null}</SDot>
                  <SText>
                    <SLabel $cards={cards}>{option.label}</SLabel>
                    {option.description ? <SDescription>{option.description}</SDescription> : null}
                  </SText>
                  {option.meta ? <SMeta>{option.meta}</SMeta> : null}
                </SOption>
              )}
            </Pressable>
          );
        })}
      </SOptions>
      {error ? <SError accessibilityLiveRegion="polite">{error}</SError> : null}
    </SGroup>
  );
};
