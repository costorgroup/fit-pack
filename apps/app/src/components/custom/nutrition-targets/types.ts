import type { TNutritionTargets } from '@fitpack/api-client';

export type TNutritionTargetsProps = {
  targets: TNutritionTargets | null;
  status: string;
  /** Smaller layout for the dashboard. */
  compact?: boolean;
};
