export type TSiteHeaderProps = {
  companyName: string;
  /** `null` while sign-up is closed: "Započni" is hidden. */
  registerUrl: string | null;
  loginUrl: string;
  appStoreUrl: string | null;
  playStoreUrl: string | null;
};
