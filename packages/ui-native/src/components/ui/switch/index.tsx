import { useTheme } from '@emotion/react';
import { Switch as RNSwitch } from 'react-native';
import { SDescription, SLabel, SRow, SText } from './styles';
import type { TSwitchProps } from './types';

/** Labelled platform switch; the whole row toggles it. */
export const Switch = ({ label, description, value, onValueChange, disabled }: TSwitchProps) => {
  const theme = useTheme();
  return (
    <SRow
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked: value, disabled: !!disabled }}
    >
      <SText>
        <SLabel>{label}</SLabel>
        {description ? <SDescription>{description}</SDescription> : null}
      </SText>
      <RNSwitch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityElementsHidden
        importantForAccessibility="no"
        trackColor={{ false: theme.colors.border.strong, true: theme.colors.accent.strong }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={theme.colors.border.strong}
      />
    </SRow>
  );
};
