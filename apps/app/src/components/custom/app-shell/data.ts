import type { TMessageKey } from '@fitpack/i18n';
import { ICON_PATHS } from '@fitpack/theme';
import type { Route } from 'next';

type TCustomerCategory = {
  key: string;
  labelKey: TMessageKey;
  icon: string;
  items: readonly { href: Route; label: string }[];
};

/**
 * Primary customer navigation (spec §5.2): the same five sections and icons as the mobile
 * app. Plans and billing live under Profile, which is the only section with sub-pages.
 */
export const CUSTOMER_NAV: readonly TCustomerCategory[] = [
  {
    key: 'home',
    labelKey: 'nav.home',
    icon: ICON_PATHS.home,
    items: [{ href: '/dashboard', label: 'Pregled' }],
  },
  {
    key: 'menu',
    labelKey: 'nav.menu',
    icon: ICON_PATHS.menu,
    items: [{ href: '/menu', label: 'Meni' }],
  },
  {
    key: 'calendar',
    labelKey: 'nav.calendar',
    icon: ICON_PATHS.calendar,
    items: [{ href: '/calendar', label: 'Kalendar' }],
  },
  {
    key: 'deliveries',
    labelKey: 'nav.deliveries',
    icon: ICON_PATHS.deliveries,
    items: [{ href: '/deliveries', label: 'Dostave' }],
  },
  {
    key: 'profile',
    labelKey: 'nav.profile',
    icon: ICON_PATHS.profile,
    items: [
      { href: '/profile', label: 'Profil' },
      { href: '/progress', label: 'Moji ciljevi' },
      { href: '/household', label: 'Domaćinstvo' },
      { href: '/preferences', label: 'Ishrana i alergeni' },
      { href: '/plans', label: 'Planovi' },
      { href: '/billing', label: 'Plaćanja i porudžbine' },
      { href: '/support', label: 'Podrška' },
    ],
  },
];

export const CUSTOMER_USER_LINKS = [
  { href: '/profile', label: 'Profil i podešavanja', icon: ICON_PATHS.profile },
  { href: '/progress', label: 'Moji ciljevi', icon: ICON_PATHS.leaf },
  { href: '/household', label: 'Domaćinstvo', icon: ICON_PATHS.users },
  { href: '/support', label: 'Podrška', icon: ICON_PATHS.help },
];
