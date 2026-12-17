import type { TSettingsLinkGroup } from './types';

/** Profil on the web: the same groups as the mobile app, with the web's extra pages. */
export const WEB_SETTINGS_GROUPS: TSettingsLinkGroup[] = [
  {
    title: 'Nalog',
    items: [
      {
        key: 'account',
        label: 'Lični podaci',
        icon: 'profile',
        keywords: 'ime e-pošta email telefon potvrda',
        href: '/profile/account',
      },
      {
        key: 'security',
        label: 'Lozinka i bezbednost',
        icon: 'lock',
        keywords: 'lozinka šifra uređaji sesije odjava svuda bezbednost',
        href: '/profile/security',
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
        href: '/progress',
      },
      {
        key: 'preferences',
        label: 'Ishrana i alergeni',
        icon: 'leaf',
        keywords: 'alergeni namirnice ne jedem program dijeta',
        href: '/preferences',
      },
      {
        key: 'household',
        label: 'Domaćinstvo',
        icon: 'users',
        keywords: 'porodica partner dete osobe plati za sve članovi poziv',
        href: '/household',
      },
    ],
  },
  {
    title: 'Plan i plaćanja',
    items: [
      {
        key: 'plans',
        label: 'Planovi',
        icon: 'calendar',
        keywords: 'plan paket pauza produženje trajanje',
        href: '/plans',
      },
      {
        key: 'billing',
        label: 'Plaćanja i porudžbine',
        icon: 'receipt',
        keywords: 'porudžbina račun plaćanje kredit povraćaj istorija',
        href: '/billing',
      },
    ],
  },
  {
    title: 'Aplikacija',
    items: [
      {
        key: 'notifications',
        label: 'Obaveštenja',
        icon: 'bell',
        keywords: 'podsetnik push telefon e-pošta dostava novosti',
        href: '/profile/notifications',
      },
      {
        key: 'appearance',
        label: 'Izgled',
        icon: 'palette',
        keywords: 'tema tamna svetla sistemska boja',
        href: '/profile/appearance',
      },
    ],
  },
  {
    title: 'Privatnost i podrška',
    items: [
      {
        key: 'privacy',
        label: 'Privatnost i podaci',
        icon: 'shield',
        keywords:
          'brisanje naloga podaci preuzimanje privatnost izvoz kolačići uslovi korišćenja politika pravni dokumenti',
        href: '/profile/privacy',
      },
      {
        key: 'support',
        label: 'Podrška',
        icon: 'help',
        keywords: 'pomoć kontakt reklamacija pitanje',
        href: '/support',
      },
    ],
  },
];
