import type { TIngredientDetail } from '@fitpack/api-client';

export type TIngredientFormModalProps = {
  /** Null creates a new ingredient (and opens it after saving). */
  ingredient: TIngredientDetail | null;
  open: boolean;
  onClose: () => void;
};
