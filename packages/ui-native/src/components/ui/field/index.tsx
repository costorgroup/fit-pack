import { SAside, SError, SField, SHint, SLabel, SLabelRow } from './styles';
import type { TFieldProps } from './types';

/**
 * Visible label + control + hint/error. The label is hidden from screen readers because the
 * control itself carries `accessibilityLabel` (RN has no `htmlFor`).
 */
export const Field = ({ label, hint, error, aside, children }: TFieldProps) => (
  <SField>
    <SLabelRow>
      <SLabel accessibilityElementsHidden importantForAccessibility="no">
        {label}
      </SLabel>
      {aside ? <SAside>{aside}</SAside> : null}
    </SLabelRow>
    {children}
    {hint && !error ? <SHint>{hint}</SHint> : null}
    {error ? <SError accessibilityLiveRegion="polite">{error}</SError> : null}
  </SField>
);
