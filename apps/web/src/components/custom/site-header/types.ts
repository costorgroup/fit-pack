export type TSiteHeaderProps = {
  companyName: string;
  /** Support phone from the brand settings; `null` hides it. */
  phone: string | null;
  /** `null` while sign-up is closed: "Napravi nalog" is hidden. */
  registerUrl: string | null;
  loginUrl: string;
  appStoreUrl: string | null;
  playStoreUrl: string | null;
};
