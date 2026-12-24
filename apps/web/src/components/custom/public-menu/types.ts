import type { TMenuOption, TProgram, TPublicMenu } from '@fitpack/api-client';

export type TPublicMenuProps = {
  menu: TPublicMenu | null;
  /** Diets for the switch above the menu, in display order. */
  programs: TProgram[];
  /** Sign-up link for the call to action; `null` while sign-up is closed (no button). */
  registerUrl: string | null;
  /** The visitor closed the allergen note before. */
  noteHidden: boolean;
};

export type TPublicMealCardProps = { option: TMenuOption };
