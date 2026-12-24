import type { TExclusionTile } from '@fitpack/api-client';

export type TFoodGroupsProps = {
  tiles: readonly TExclusionTile[];
  /** Ingredient ids the customer does not eat. */
  excluded: ReadonlySet<string>;
  /** The excluded ids among `tiles`. */
  onChange: (ids: string[]) => void;
};
