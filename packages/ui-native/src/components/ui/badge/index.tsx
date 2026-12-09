import { SBadge, SText } from './styles';
import type { TBadgeProps } from './types';

export const Badge = ({ label, tone = 'neutral' }: TBadgeProps) => (
  <SBadge $tone={tone}>
    <SText $tone={tone}>{label}</SText>
  </SBadge>
);
