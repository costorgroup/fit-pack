import type { TOnboarding } from '@fitpack/api-client';

export type TStepProps = {
  /** The saved step this is, e.g. `PROFILE`. */
  step: string;
  onboarding: TOnboarding;
  onDone: (next: TOnboarding) => void;
  entry: 'start' | 'end';
  onExit?: () => void;
  onProgress: (step: string, index: number, keys: string[]) => void;
};
