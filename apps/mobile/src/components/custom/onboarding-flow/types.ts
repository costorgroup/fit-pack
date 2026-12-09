import type { TOnboarding } from '@fitpack/api-client';

export type TStepProps = {
  onboarding: TOnboarding;
  onDone: (next: TOnboarding) => void;
  entry: 'start' | 'end';
  onExit?: () => void;
  onProgress: (index: number, count: number) => void;
};
