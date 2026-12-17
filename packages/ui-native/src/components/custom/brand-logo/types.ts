export type TBrandLogoProps = {
  /** Accessible name; the artwork itself is decorative. */
  companyName: string;
  /** Rendered height in points (width follows the artwork). */
  height?: number;
  /** Only the cube mark, without the "fitpack" wordmark. */
  markOnly?: boolean;
  /** Override for the ink lines, e.g. mint on an always-deep-green surface. */
  inkColor?: string;
};
