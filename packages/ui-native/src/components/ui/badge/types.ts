export type TBadgeTone =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'highlight';

export type TBadgeProps = { label: string; tone?: TBadgeTone };
