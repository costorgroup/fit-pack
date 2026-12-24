import { defineText } from '@/lib/i18n/locale';
import { routes } from '@/lib/routes';

export const NAV_ITEMS = [
  { href: routes.howItWorks, key: 'howItWorks' },
  { href: routes.mealPlans, key: 'mealPlans' },
  { href: routes.weeklyMenu, key: 'weeklyMenu' },
  { href: routes.deliveryAreas, key: 'deliveryAreas' },
  { href: routes.faq, key: 'faq' },
] as const;

export const TEXT = defineText({
  sr: {
    howItWorks: 'Kako funkcioniše',
    mealPlans: 'Planovi i cene',
    weeklyMenu: 'Nedeljni meni',
    deliveryAreas: 'Zone dostave',
    faq: 'Pitanja',
    nav: 'Glavna navigacija',
    mobileNav: 'Glavna navigacija (mobilna)',
    login: 'Prijava',
    account: 'Napravi nalog',
    open: 'Otvori meni',
    close: 'Zatvori meni',
    call: 'Pozovi',
  },
  en: {
    howItWorks: 'How it works',
    mealPlans: 'Plans and prices',
    weeklyMenu: 'Weekly menu',
    deliveryAreas: 'Delivery areas',
    faq: 'Questions',
    nav: 'Main navigation',
    mobileNav: 'Main navigation (mobile)',
    login: 'Log in',
    account: 'Create an account',
    open: 'Open menu',
    close: 'Close menu',
    call: 'Call',
  },
});

/** Height of the bar; the home hero slides up underneath it by this much. */
export const HEADER_HEIGHT = 76;
