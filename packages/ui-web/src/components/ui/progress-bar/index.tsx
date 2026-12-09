'use client';

import { useId } from 'react';
import { SFill, SRow, STrack, SWrap } from './styles';
import type { TProgressBarProps } from './types';

/** Determinate progress (e.g. protein eaten vs. daily goal). */
export const ProgressBar = ({
  label,
  value,
  max,
  valueText,
  tone = 'accent',
  compact = false,
}: TProgressBarProps) => {
  const labelId = useId();
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const text = valueText ?? `${Math.round(percent)}%`;
  return (
    <SWrap>
      {!compact && (
        <SRow>
          <span id={labelId}>{label}</span>
          <span>{text}</span>
        </SRow>
      )}
      <STrack
        role="progressbar"
        aria-labelledby={compact ? undefined : labelId}
        aria-label={compact ? label : undefined}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={typeof text === 'string' ? text : undefined}
      >
        <SFill $tone={tone} $percent={percent} />
      </STrack>
    </SWrap>
  );
};
