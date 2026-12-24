import { telHref, viberHref, whatsappHref } from '@/lib/tel';
import { BRAND_MARKS, ENVELOPE_PATH, HANDSET_PATH } from './data';
import type { TContactChannelsProps } from './types';

type TChannel = {
  name: string;
  /** What is written next to the name: a number, an address or a profile. */
  value: string;
  href: string;
  path: string;
  isMark: boolean;
};

const MARKS: string[] = Object.values(BRAND_MARKS);

/** "https://www.instagram.com/fitpack/" → "@fitpack" */
const profileOf = (url: string) => {
  const last = new URL(url).pathname.split('/').filter(Boolean).at(-1) ?? '';
  return last.startsWith('@') ? last : `@${last}`;
};

/** The channels that are set, in the order people look for them. */
export const toChannels = (
  c: TContactChannelsProps,
  names: { phone: string; email: string },
): TChannel[] => {
  const channel = (
    value: string | null,
    name: string,
    href: (value: string) => string,
    path: string,
    show = (v: string) => v,
  ) =>
    value
      ? [{ name, value: show(value), href: href(value), path, isMark: MARKS.includes(path) }]
      : [];
  const same = (url: string) => url;
  return [
    ...channel(c.supportPhone, names.phone, telHref, HANDSET_PATH),
    ...channel(c.viberPhone, 'Viber', viberHref, BRAND_MARKS.viber),
    ...channel(c.whatsappPhone, 'WhatsApp', whatsappHref, BRAND_MARKS.whatsapp),
    ...channel(c.supportEmail, names.email, (v) => `mailto:${v}`, ENVELOPE_PATH),
    ...channel(c.instagramUrl, 'Instagram', same, BRAND_MARKS.instagram, profileOf),
    ...channel(c.facebookUrl, 'Facebook', same, BRAND_MARKS.facebook, profileOf),
    ...channel(c.tiktokUrl, 'TikTok', same, BRAND_MARKS.tiktok, profileOf),
  ];
};
