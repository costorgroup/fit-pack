export type TBrandLogoSize = 'sm' | 'md' | 'lg';

export type TBrandLogoProps = {
  companyName: string;
  /** Small label after the name, e.g. "Admin". */
  suffix?: string;
  size?: TBrandLogoSize;
  /** Only the mark (the name stays as visually hidden text). */
  markOnly?: boolean;
};
