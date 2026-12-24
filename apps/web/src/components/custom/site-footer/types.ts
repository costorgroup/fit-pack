import type { TContactChannelsProps } from '../contact-links/types';

export type TSiteFooterProps = {
  companyName: string;
  channels: TContactChannelsProps;
  /** Verified store listing URLs; `null` renders a "coming soon" note, never a fake link. */
  appStoreUrl: string | null;
  playStoreUrl: string | null;
};
