import type { Route } from 'next';
import { defineText, type TSiteLocale } from '@/lib/i18n/locale';
import { routes } from '@/lib/routes';

type TLocalized = Record<TSiteLocale, string>;

export const TEXT = defineText({
  sr: {
    app: 'Mobilna aplikacija',
    soon: 'Uskoro na App Store i Google Play prodavnicama.',
  },
  en: { app: 'Mobile app', soon: 'Coming soon to the App Store and Google Play.' },
});

export const FOOTER_GROUPS: ReadonlyArray<{
  title: TLocalized;
  links: ReadonlyArray<{ href: Route; label: TLocalized }>;
}> = [
  {
    title: { sr: 'Usluga', en: 'Service' },
    links: [
      { href: routes.howItWorks, label: { sr: 'Kako funkcioniše', en: 'How it works' } },
      { href: routes.mealPlans, label: { sr: 'Planovi i cene', en: 'Plans and prices' } },
      { href: routes.deliveryAreas, label: { sr: 'Zone dostave', en: 'Delivery areas' } },
    ],
  },
  {
    title: { sr: 'Hrana i bezbednost', en: 'Food and safety' },
    links: [
      { href: routes.weeklyMenu, label: { sr: 'Nedeljni meni', en: 'Weekly menu' } },
      { href: routes.allergens, label: { sr: 'Alergeni', en: 'Allergens' } },
      { href: routes.foodSafety, label: { sr: 'Bezbednost hrane', en: 'Food safety' } },
    ],
  },
  {
    title: { sr: 'Kompanija', en: 'Company' },
    links: [
      { href: routes.about, label: { sr: 'O nama', en: 'About us' } },
      { href: routes.blog, label: { sr: 'Blog', en: 'Blog' } },
      { href: routes.faq, label: { sr: 'Česta pitanja', en: 'Common questions' } },
      { href: routes.contact, label: { sr: 'Kontakt', en: 'Contact' } },
    ],
  },
  {
    title: { sr: 'Pravno', en: 'Legal' },
    links: [
      { href: routes.terms, label: { sr: 'Uslovi korišćenja', en: 'Terms of use' } },
      { href: routes.privacy, label: { sr: 'Politika privatnosti', en: 'Privacy policy' } },
      { href: routes.cookies, label: { sr: 'Politika kolačića', en: 'Cookie policy' } },
      { href: routes.complaints, label: { sr: 'Reklamacije', en: 'Complaints' } },
    ],
  },
];
