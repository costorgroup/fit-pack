import { ICON_PATHS } from '@fitpack/theme';
import type { Route } from 'next';

export type TAdminNavItem = {
  href: Route;
  label: string;
  permission?: string;
  /** Heading in the sub-navigation. */
  group?: string;
};

export type TAdminNavGroup = {
  key: string;
  title: string;
  /** Rail icon (24×24 stroke path). */
  icon: string;
  hideInRail?: boolean;
  items: readonly TAdminNavItem[];
};

/**
 * Module navigation, filtered by the signed-in staff member's permissions: a few categories in the
 * rail, one topic per page in the sub-navigation (ADR 046).
 * This is a convenience only: the API authorizes every request.
 */
export const ADMIN_NAV: readonly TAdminNavGroup[] = [
  {
    key: 'overview',
    title: 'Pregled',
    icon: ICON_PATHS.grid,
    items: [
      { href: '/dashboard', label: 'Kontrolna tabla' },
      { href: '/analytics', label: 'Analitika', permission: 'analytics.read' },
    ],
  },
  {
    key: 'customers',
    title: 'Kupci',
    icon: ICON_PATHS.users,
    items: [
      { href: '/customers', label: 'Kupci', permission: 'customers.read' },
      { href: '/subscriptions', label: 'Pretplate', permission: 'subscriptions.read' },
      { href: '/orders', label: 'Porudžbine', permission: 'orders.read' },
      { href: '/change-requests', label: 'Zahtevi za izmenu', permission: 'subscriptions.read' },
      { href: '/support', label: 'Podrška', permission: 'support.inbox', group: 'Komunikacija' },
      {
        href: '/announcements',
        label: 'Obaveštenja',
        permission: 'announcements.send',
        group: 'Komunikacija',
      },
    ],
  },
  {
    key: 'offer',
    title: 'Ponuda',
    icon: ICON_PATHS.book,
    items: [
      { href: '/menus', label: 'Meniji', permission: 'catalog.read', group: 'Jela' },
      { href: '/recipes', label: 'Recepti', permission: 'catalog.read', group: 'Jela' },
      { href: '/ingredients', label: 'Namirnice', permission: 'catalog.read', group: 'Jela' },
      {
        href: '/ingredient-categories',
        label: 'Kategorije namirnica',
        permission: 'catalog.read',
        group: 'Jela',
      },
      { href: '/allergens', label: 'Alergeni', permission: 'catalog.read', group: 'Jela' },
      {
        href: '/nutrition',
        label: 'Nutritivne vrednosti',
        permission: 'catalog.read',
        group: 'Jela',
      },
      { href: '/packages', label: 'Paketi', permission: 'catalog.read', group: 'Paketi' },
      { href: '/durations', label: 'Trajanja', permission: 'catalog.read', group: 'Paketi' },
      { href: '/programs', label: 'Programi ishrane', permission: 'catalog.read', group: 'Paketi' },
    ],
  },
  {
    key: 'kitchen',
    title: 'Kuhinja',
    icon: ICON_PATHS.chefHat,
    items: [
      { href: '/production', label: 'Proizvodnja', permission: 'catalog.read', group: 'Rad' },
      { href: '/kitchen', label: 'Smena (serije)', permission: 'production.release', group: 'Rad' },
      { href: '/packing', label: 'Pakovanje', permission: 'packing.verify', group: 'Rad' },
      { href: '/kitchen-load', label: 'Opterećenje', permission: 'catalog.read', group: 'Rad' },
      {
        href: '/kitchen-safety',
        label: 'Unakrsni kontakt',
        permission: 'catalog.read',
        group: 'Bezbednost i rokovi',
      },
      {
        href: '/kitchen-safety/holding',
        label: 'Rokovi čuvanja',
        permission: 'catalog.read',
        group: 'Bezbednost i rokovi',
      },
      {
        href: '/kitchen-schedule',
        label: 'Rokovi za izmene',
        permission: 'catalog.read',
        group: 'Bezbednost i rokovi',
      },
      {
        href: '/kitchen-schedule/closures',
        label: 'Neradni dani',
        permission: 'catalog.read',
        group: 'Bezbednost i rokovi',
      },
    ],
  },
  {
    key: 'procurement',
    title: 'Nabavka',
    icon: ICON_PATHS.box,
    items: [
      { href: '/inventory', label: 'Zalihe', permission: 'catalog.read', group: 'Magacin' },
      {
        href: '/inventory/movements',
        label: 'Kretanja zaliha',
        permission: 'catalog.read',
        group: 'Magacin',
      },
      { href: '/traceability', label: 'Sledljivost', permission: 'catalog.read', group: 'Magacin' },
      {
        href: '/procurement',
        label: 'Trebovanje',
        permission: 'catalog.read',
        group: 'Naručivanje',
      },
      {
        href: '/procurement/orders',
        label: 'Narudžbenice',
        permission: 'catalog.read',
        group: 'Naručivanje',
      },
      { href: '/suppliers', label: 'Dobavljači', permission: 'catalog.read', group: 'Naručivanje' },
      { href: '/packaging', label: 'Ambalaža', permission: 'catalog.read', group: 'Naručivanje' },
    ],
  },
  {
    key: 'delivery',
    title: 'Dostava',
    icon: ICON_PATHS.deliveries,
    items: [
      { href: '/deliveries', label: 'Dostave', permission: 'delivery.assign', group: 'Rad' },
      { href: '/routes', label: 'Rute', permission: 'delivery.assign', group: 'Rad' },
      { href: '/drivers/cash', label: 'Gotovina vozača', permission: 'cash.settle', group: 'Rad' },
      { href: '/drivers', label: 'Vozači', permission: 'delivery.assign', group: 'Podešavanja' },
      {
        href: '/drivers/vehicles',
        label: 'Vozila',
        permission: 'delivery.assign',
        group: 'Podešavanja',
      },
      {
        href: '/delivery-settings',
        label: 'Načini dostave',
        permission: 'catalog.read',
        group: 'Podešavanja',
      },
      {
        href: '/delivery-settings/windows',
        label: 'Periodi i termini',
        permission: 'catalog.read',
        group: 'Podešavanja',
      },
      {
        href: '/driver/today',
        label: 'Današnja ruta',
        permission: 'delivery.confirm',
        group: 'Za vozača',
      },
      {
        href: '/driver/cash-reconciliation',
        label: 'Obračun gotovine',
        permission: 'delivery.confirm',
        group: 'Za vozača',
      },
    ],
  },
  {
    key: 'finance',
    title: 'Finansije',
    icon: ICON_PATHS.wallet,
    items: [
      { href: '/payments', label: 'Plaćanja', permission: 'payments.read', group: 'Naplata' },
      {
        href: '/payment-settings',
        label: 'Načini plaćanja',
        permission: 'settings.payments',
        group: 'Naplata',
      },
      {
        href: '/fiscalization',
        label: 'Fiskalizacija',
        permission: 'fiscal.manage',
        group: 'Naplata',
      },
      { href: '/price-books', label: 'Cenovnici', permission: 'catalog.read', group: 'Cene' },
      { href: '/costs', label: 'Troškovi i marže', permission: 'catalog.read', group: 'Cene' },
      { href: '/promotions', label: 'Promocije', permission: 'promotions.write', group: 'Cene' },
    ],
  },
  {
    key: 'site',
    title: 'Sajt',
    icon: ICON_PATHS.globe,
    items: [
      { href: '/content', label: 'Stranice', permission: 'content.write', group: 'Sadržaj' },
      {
        href: '/content/faq',
        label: 'Česta pitanja',
        permission: 'content.write',
        group: 'Sadržaj',
      },
      {
        href: '/content/testimonials',
        label: 'Utisci kupaca',
        permission: 'content.write',
        group: 'Sadržaj',
      },
      {
        href: '/content/contact',
        label: 'Kontakt i mreže',
        permission: 'content.write',
        group: 'Sadržaj',
      },
      {
        href: '/legal/documents',
        label: 'Pravni dokumenti',
        permission: 'legal.manage',
        group: 'Pravno',
      },
      {
        href: '/legal/cookies',
        label: 'Registar kolačića',
        permission: 'legal.manage',
        group: 'Pravno',
      },
      {
        href: '/legal/cookie-categories',
        label: 'Kategorije kolačića',
        permission: 'legal.manage',
        group: 'Pravno',
      },
      {
        href: '/legal/consent',
        label: 'Objava i saglasnosti',
        permission: 'legal.manage',
        group: 'Pravno',
      },
    ],
  },
  {
    key: 'system',
    title: 'Sistem',
    icon: ICON_PATHS.sliders,
    items: [
      { href: '/settings', label: 'Gradovi', permission: 'settings.geography', group: 'Lokacije' },
      {
        href: '/settings/zones',
        label: 'Zone dostave',
        permission: 'settings.geography',
        group: 'Lokacije',
      },
      {
        href: '/settings/kitchens',
        label: 'Kuhinje',
        permission: 'settings.geography',
        group: 'Lokacije',
      },
      { href: '/staff', label: 'Zaposleni', permission: 'staff.manage', group: 'Uprava' },
      {
        href: '/privacy-requests',
        label: 'Zahtevi za privatnost',
        permission: 'customers.read',
        group: 'Uprava',
      },
      { href: '/audit', label: 'Revizioni trag', permission: 'audit.read', group: 'Uprava' },
      { href: '/features', label: 'Funkcije', permission: 'settings.features', group: 'Uprava' },
      {
        href: '/readiness',
        label: 'Spremnost',
        permission: 'staff.manage',
        group: 'Uprava',
      },
    ],
  },
];

/** Own account (ADR 028): every signed-in staff member, no permission needed; opened from the user menu. */
export const ACCOUNT_NAV: TAdminNavGroup = {
  key: 'account',
  title: 'Moj nalog',
  hideInRail: true,
  icon: ICON_PATHS.profile,
  items: [
    { href: '/account', label: 'Profil' },
    { href: '/account/password', label: 'Lozinka' },
    { href: '/account/devices', label: 'Prijavljeni uređaji' },
    { href: '/account/two-step', label: 'Potvrda u dva koraka' },
  ],
};
