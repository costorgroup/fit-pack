export type TStoreButtonsProps = {
  appStoreUrl: string | null;
  playStoreUrl: string | null;
  /** `compact` for the header (icon + store name only). */
  size?: 'compact' | 'regular';
};
