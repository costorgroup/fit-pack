import type { TMenuOption, TPublicPage } from '@fitpack/api-client';
import type { TPublicAllergen } from '@/lib/catalog';

export type TAllergensPageProps = {
  page: TPublicPage | null;
  fallbackTitle: string;
  allergens: TPublicAllergen[];
  /** Different dishes of the published menu. */
  dishes: TMenuOption[];
  /** Sign-up link for the call to action; `null` while sign-up is closed (no button). */
  registerUrl: string | null;
};
export type TDishCheckProps = Pick<TAllergensPageProps, 'allergens' | 'dishes'>;
