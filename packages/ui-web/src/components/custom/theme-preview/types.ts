export type TThemePreviewColors = {
  /** Page background. */
  canvas: string;
  /** Panels/cards. */
  surface: string;
  /** Text and lines; mixed into the canvas for the skeleton bars. */
  ink: string;
  accent: string;
};

export type TThemePreviewProps = {
  colors: TThemePreviewColors;
  /** Second scheme shown on the lower-right half (the "system" option). */
  split?: TThemePreviewColors;
  className?: string;
};
