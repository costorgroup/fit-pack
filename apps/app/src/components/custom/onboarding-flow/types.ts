import type { TStepProps } from '@/lib/plan';

export type TReport = TStepProps['onProgress'];
export type TStepState = 'done' | 'current' | 'upcoming';

/** `entry`: `start`, `end` or the key of one screen. */
export type TPosition = { step: string; entry: string };

/** The open step as reported by its screens. */
export type TOpenStep = { keys: string[]; index: number; go: (index: number) => void };

export type TTreeScreen = {
  key: string;
  label: string;
  state: TStepState;
  /** Absent while the screen cannot be opened from here. */
  onOpen?: () => void;
};
export type TTreeSection = {
  key: string;
  label: string;
  state: TStepState;
  /** What was answered, shown under a finished section. */
  answer?: string | null;
  fill: number;
  screens: TTreeScreen[];
  onOpen?: () => void;
};
export type TStepsTreeProps = { sections: TTreeSection[]; onNavigate?: () => void };
