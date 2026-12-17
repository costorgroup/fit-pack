import type { TIconName } from '@fitpack/theme';
import type { Href } from 'expo-router';

/** Pages under /settings/[page]; other rows open screens elsewhere. */
export const SETTINGS_PAGES = {
  account: 'Lični podaci',
  security: 'Lozinka i bezbednost',
  orders: 'Porudžbine i kredit',
  notifications: 'Obaveštenja',
  appearance: 'Izgled',
  privacy: 'Privatnost i podaci',
  about: 'O aplikaciji',
} as const;
export type TSettingsPage = keyof typeof SETTINGS_PAGES;

export const isSettingsPage = (key: string | undefined): key is TSettingsPage =>
  !!key && key in SETTINGS_PAGES;

export type TSettingsItem = {
  key: string;
  label: string;
  icon: TIconName;
  /** More words the search finds this row by (what is on its page). */
  keywords: string;
  target: { page: TSettingsPage } | { href: Href } | { action: 'logout' };
  /** Development builds only. */
  dev?: boolean;
};

export type TSettingsGroup = { title: string; items: TSettingsItem[] };

const page = (key: TSettingsPage) => ({ page: key });

/** Profil, grouped like a phone's settings (one row per page). */
export const SETTINGS_GROUPS: TSettingsGroup[] = [
  {
    title: 'Nalog',
    items: [
      {
        key: 'account',
        label: SETTINGS_PAGES.account,
        icon: 'profile',
        keywords: 'ime e-pošta email telefon potvrda verifikacija',
        target: page('account'),
      },
      {
        key: 'security',
        label: SETTINGS_PAGES.security,
        icon: 'lock',
        keywords: 'lozinka šifra uređaji sesije odjava svuda bezbednost',
        target: page('security'),
      },
    ],
  },
  {
    title: 'Ishrana i domaćinstvo',
    items: [
      {
        key: 'progress',
        label: 'Moji ciljevi',
        icon: 'target',
        keywords: 'kalorije težina kilaža visina cilj makro proteini napredak',
        target: { href: '/progress' },
      },
      {
        key: 'household',
        label: 'Domaćinstvo',
        icon: 'users',
        keywords: 'porodica partner dete osobe plati za sve članovi poziv',
        target: { href: '/household' },
      },
    ],
  },
  {
    title: 'Plan i plaćanja',
    items: [
      {
        key: 'orders',
        label: SETTINGS_PAGES.orders,
        icon: 'receipt',
        keywords: 'porudžbina račun plaćanje kredit povraćaj istorija',
        target: page('orders'),
      },
    ],
  },
  {
    title: 'Aplikacija',
    items: [
      {
        key: 'notifications',
        label: SETTINGS_PAGES.notifications,
        icon: 'bell',
        keywords: 'podsetnik push telefon e-pošta dostava novosti',
        target: page('notifications'),
      },
      {
        key: 'appearance',
        label: SETTINGS_PAGES.appearance,
        icon: 'palette',
        keywords: 'tema tamna svetla sistemska boja',
        target: page('appearance'),
      },
      {
        key: 'ui-kit',
        label: 'UI komponente (razvoj)',
        icon: 'code',
        keywords: 'dizajn komponente',
        target: { href: '/ui-kit' },
        dev: true,
      },
    ],
  },
  {
    title: 'Privatnost i podrška',
    items: [
      {
        key: 'support',
        label: 'Podrška',
        icon: 'help',
        keywords: 'pomoć pitanje problem poruka kontakt žalba',
        target: { href: '/support' },
      },
      {
        key: 'privacy',
        label: SETTINGS_PAGES.privacy,
        icon: 'shield',
        keywords:
          'brisanje naloga podaci preuzimanje privatnost praćenje uslovi korišćenja politika pravni dokumenti',
        target: page('privacy'),
      },
      {
        key: 'about',
        label: SETTINGS_PAGES.about,
        icon: 'info',
        keywords: 'verzija uslovi politika kontakt',
        target: page('about'),
      },
    ],
  },
];

export { searchSettings } from '@fitpack/contracts';
