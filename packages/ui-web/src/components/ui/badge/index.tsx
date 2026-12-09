'use client';

import { SBadge } from './styles';
import type { TBadgeProps } from './types';

/** Small pill label for statuses, roles and tags. Text must carry the meaning, not color. */
export const Badge = ({ tone = 'neutral', ...props }: TBadgeProps) => (
  <SBadge {...props} $tone={tone} />
);

Badge.displayName = 'Badge';
