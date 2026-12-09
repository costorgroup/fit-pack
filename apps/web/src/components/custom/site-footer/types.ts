export type TSiteFooterProps = {
  companyName: string;
  /** Verified store listing URLs; `null` renders a "coming soon" note, never a fake link. */
  appStoreUrl: string | null;
  playStoreUrl: string | null;
};
