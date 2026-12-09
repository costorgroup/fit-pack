import { View } from 'react-native';
import { SBox, SError, SLabel, SMark, SRow } from './styles';
import type { TCheckboxProps } from './types';

export const Checkbox = ({ label, checked, onChange, error }: TCheckboxProps) => (
  <View>
    <SRow
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      accessibilityHint={error}
    >
      <SBox $checked={checked} $invalid={!!error}>
        {checked ? <SMark>✓</SMark> : null}
      </SBox>
      <SLabel>{label}</SLabel>
    </SRow>
    {error ? <SError accessibilityLiveRegion="polite">{error}</SError> : null}
  </View>
);
