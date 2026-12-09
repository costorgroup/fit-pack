import type { TRecipeVersion } from '@fitpack/api-client';

export type TRecipeAnalysisPanelProps = {
  version: TRecipeVersion;
  /** Unsaved edits exist: the analysis reflects the last saved draft. */
  stale: boolean;
};
