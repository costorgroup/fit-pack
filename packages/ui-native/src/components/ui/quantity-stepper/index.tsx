import { IconButton } from '../icon-button';
import { SGroup, SNumber, SUnit, SValue } from './styles';
import type { TQuantityStepperProps } from './types';

/** − value + for small whole quantities. Screen readers get an adjustable control. */
export const QuantityStepper = ({
  label,
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  unit,
}: TQuantityStepperProps) => (
  <SGroup
    accessible
    accessibilityRole="adjustable"
    accessibilityLabel={label}
    accessibilityValue={{ min, max, now: value, text: unit ? `${value} ${unit}` : String(value) }}
    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
    onAccessibilityAction={({ nativeEvent }) => {
      if (nativeEvent.actionName === 'increment') onChange(Math.min(max, value + step));
      if (nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - step));
    }}
  >
    <IconButton
      label={`Smanji: ${label}`}
      icon="minus"
      variant="outline"
      size="sm"
      disabled={value - step < min}
      onPress={() => onChange(Math.max(min, value - step))}
    />
    <SValue>
      <SNumber>{value}</SNumber>
      {unit ? <SUnit>{unit}</SUnit> : null}
    </SValue>
    <IconButton
      label={`Povećaj: ${label}`}
      icon="plus"
      variant="outline"
      size="sm"
      disabled={value + step > max}
      onPress={() => onChange(Math.min(max, value + step))}
    />
  </SGroup>
);
