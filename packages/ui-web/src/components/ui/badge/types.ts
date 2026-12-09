import type { HTMLAttributes } from 'react';

export type TBadgeTone =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'highlight';

export type TBadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: TBadgeTone;
};
