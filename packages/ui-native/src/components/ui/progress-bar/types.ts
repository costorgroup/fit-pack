export type TProgressTone = 'accent' | 'highlight' | 'info' | 'warning' | 'danger';

export type TProgressBarProps = {
  label: string;
  value: number;
  max: number;
  valueText?: string;
  tone?: TProgressTone;
};
