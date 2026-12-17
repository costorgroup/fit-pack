import { ICON_PATHS } from '@fitpack/theme';
import type { Route } from 'next';

export type TAdminNavItem = { href: Route; label: string; permission?: string };

export type TAdminNavGroup = {
  key: string;
  title: string;
  /** Rail icon (24×24 stroke path). */
  icon: string;
  items: readonly TAdminNavItem[];
};

/**
 * Module navigation, filtered by the signed-in staff member's permissions.
 * This is a convenience only: the API authorizes every request.
 */
export const ADMIN_NAV: readonly TAdminNavGroup[] = [
  {
    key: 'overview',
    title: 'Pregled',
    icon: ICON_PATHS.grid,
    items: [{ href: '/dashboard', label: 'Kontrolna tabla' }],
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
      { href: '/support', label: 'Podrška', permission: 'support.inbox' },
      { href: '/announcements', label: 'Obaveštenja', permission: 'announcements.send' },
    ],
  },
  {
    key: 'catalog',
    title: 'Katalog',
    icon: ICON_PATHS.book,
    items: [
      { href: '/menus', label: 'Meniji', permission: 'catalog.read' },
      { href: '/packages', label: 'Paketi i programi', permission: 'catalog.read' },
      { href: '/recipes', label: 'Recepti', permission: 'catalog.read' },
      { href: '/ingredients', label: 'Namirnice', permission: 'catalog.read' },
      { href: '/ingredient-categories', label: 'Kategorije namirnica', permission: 'catalog.read' },
      { href: '/allergens', label: 'Alergeni', permission: 'catalog.read' },
      { href: '/nutrition', label: 'Nutritivne vrednosti', permission: 'catalog.read' },
    ],
  },
  {
    key: 'kitchen',
    title: 'Kuhinja',
    icon: ICON_PATHS.chefHat,
    items: [
      { href: '/kitchen-safety', label: 'Bezbednost kuhinje', permission: 'catalog.read' },
      { href: '/kitchen-schedule', label: 'Rokovi i neradni dani', permission: 'catalog.read' },
      { href: '/kitchen', label: 'Smena (serije)', permission: 'production.release' },
      { href: '/production', label: 'Proizvodnja', permission: 'catalog.read' },
      { href: '/kitchen-load', label: 'Opterećenje kuhinja', permission: 'catalog.read' },
      { href: '/packing', label: 'Pakovanje', permission: 'packing.verify' },
    ],
  },
  {
    key: 'procurement',
    title: 'Nabavka',
    icon: ICON_PATHS.box,
    items: [
      { href: '/inventory', label: 'Zalihe', permission: 'catalog.read' },
      { href: '/procurement', label: 'Trebovanje', permission: 'catalog.read' },
      { href: '/traceability', label: 'Sledljivost', permission: 'catalog.read' },
      { href: '/suppliers', label: 'Dobavljači', permission: 'catalog.read' },
      { href: '/packaging', label: 'Ambalaža', permission: 'catalog.read' },
    ],
  },
  {
    key: 'delivery',
    title: 'Dostava',
    icon: ICON_PATHS.deliveries,
    items: [
      { href: '/deliveries', label: 'Dostave', permission: 'delivery.assign' },
      { href: '/routes', label: 'Rute', permission: 'delivery.assign' },
      { href: '/drivers', label: 'Vozači i gotovina', permission: 'delivery.assign' },
      { href: '/delivery-settings', label: 'Načini i termini', permission: 'catalog.read' },
    ],
  },
  {
    key: 'finance',
    title: 'Finansije',
    icon: ICON_PATHS.wallet,
    items: [
      { href: '/payments', label: 'Plaćanja', permission: 'payments.read' },
      { href: '/payment-settings', label: 'Načini plaćanja', permission: 'settings.payments' },
      { href: '/fiscalization', label: 'Fiskalizacija', permission: 'fiscal.manage' },
      { href: '/price-books', label: 'Cenovnici', permission: 'catalog.read' },
      { href: '/costs', label: 'Troškovi i marže', permission: 'catalog.read' },
      { href: '/analytics', label: 'Analitika', permission: 'analytics.read' },
      { href: '/promotions', label: 'Promocije', permission: 'promotions.write' },
    ],
  },
  {
    key: 'legal',
    title: 'Pravno i privatnost',
    icon: ICON_PATHS.shield,
    items: [
      { href: '/legal/documents', label: 'Pravni dokumenti', permission: 'legal.manage' },
      { href: '/legal/cookies', label: 'Registar kolačića', permission: 'legal.manage' },
      {
        href: '/legal/cookie-categories',
        label: 'Kategorije kolačića',
        permission: 'legal.manage',
      },
      {
        href: '/legal/consent',
        label: 'Objava i istorija saglasnosti',
        permission: 'legal.manage',
      },
    ],
  },
  {
    key: 'system',
    title: 'Sistem',
    icon: ICON_PATHS.sliders,
    items: [
      { href: '/content', label: 'Sadržaj sajta', permission: 'content.write' },
      { href: '/settings', label: 'Gradovi i kuhinje', permission: 'settings.geography' },
      { href: '/staff', label: 'Zaposleni', permission: 'staff.manage' },
      { href: '/features', label: 'Funkcije', permission: 'settings.features' },
      { href: '/audit', label: 'Revizioni trag', permission: 'audit.read' },
      { href: '/privacy-requests', label: 'Zahtevi za privatnost', permission: 'customers.read' },
      { href: '/readiness', label: 'Spremnost za pokretanje', permission: 'staff.manage' },
    ],
  },
  {
    key: 'driver',
    title: 'Vozač',
    icon: ICON_PATHS.mapPin,
    items: [
      { href: '/driver/today', label: 'Današnja ruta', permission: 'delivery.confirm' },
      {
        href: '/driver/cash-reconciliation',
        label: 'Obračun gotovine',
        permission: 'delivery.confirm',
      },
    ],
  },
];

/** Own account (ADR 028): every signed-in staff member, no permission needed; last in the rail. */
export const ACCOUNT_NAV: TAdminNavGroup = {
  key: 'account',
  title: 'Moj nalog',
  icon: ICON_PATHS.profile,
  items: [
    { href: '/account', label: 'Profil' },
    { href: '/account/password', label: 'Lozinka' },
    { href: '/account/devices', label: 'Prijavljeni uređaji' },
    { href: '/account/two-step', label: 'Potvrda u dva koraka' },
  ],
};
