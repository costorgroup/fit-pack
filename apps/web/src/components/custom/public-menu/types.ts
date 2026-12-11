import type { TPublicMenu } from '@fitpack/api-client';

export type TPublicMenuProps = {
  menu: TPublicMenu | null;
  /** Sign-up link for the call to action; `null` while sign-up is closed (no button). */
  registerUrl: string | null;
};
