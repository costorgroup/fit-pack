/** Channels of the brand settings (admin → Sadržaj sajta → Kontakt i mreže); `null` hides one. */
export type TContactChannelsProps = {
  supportPhone: string | null;
  supportEmail: string | null;
  viberPhone: string | null;
  whatsappPhone: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  tiktokUrl: string | null;
};

export type TContactLinksProps = {
  channels: TContactChannelsProps;
  /** `icons`: a row of round buttons; `list`: rows with the number or name written out. */
  look: 'icons' | 'list';
};
