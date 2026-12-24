import type { TPublicPage } from '@fitpack/api-client';

export type TFoodSafetyProps = {
  page: TPublicPage;
  /** Sign-up link for the call to action; `null` while sign-up is closed (no button). */
  registerUrl: string | null;
};
export type TMealLabelProps = {
  /** Which published section is being read, 0 = the first one. */
  active: number;
};
