import { SFill, SLabel, SRow, STrack, SValue, SWrap } from './styles';
import type { TProgressBarProps } from './types';

export const ProgressBar = ({
  label,
  value,
  max,
  valueText,
  tone = 'accent',
}: TProgressBarProps) => {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const text = valueText ?? `${Math.round(percent)}%`;
  return (
    <SWrap
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: value, text }}
    >
      <SRow>
        <SLabel>{label}</SLabel>
        <SValue>{text}</SValue>
      </SRow>
      <STrack>
        <SFill $tone={tone} $percent={percent} />
      </STrack>
    </SWrap>
  );
};
