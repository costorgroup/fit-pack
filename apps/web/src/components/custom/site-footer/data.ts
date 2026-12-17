import type { Route } from 'next';
import { routes } from '@/lib/routes';

export const FOOTER_GROUPS: ReadonlyArray<{
  title: string;
  links: ReadonlyArray<{ href: Route; label: string }>;
}> = [
  {
    title: 'Usluga',
    links: [
      { href: routes.howItWorks, label: 'Kako funkcioniše' },
      { href: routes.mealPlans, label: 'Planovi obroka' },
      { href: routes.pricing, label: 'Cene' },
      { href: routes.deliveryAreas, label: 'Zone dostave' },
    ],
  },
  {
    title: 'Hrana i bezbednost',
    links: [
      { href: routes.weeklyMenu, label: 'Nedeljni meni' },
      { href: routes.allergens, label: 'Alergeni' },
      { href: routes.foodSafety, label: 'Bezbednost hrane' },
    ],
  },
  {
    title: 'Kompanija',
    links: [
      { href: routes.about, label: 'O nama' },
      { href: routes.blog, label: 'Blog' },
      { href: routes.faq, label: 'Česta pitanja' },
      { href: routes.contact, label: 'Kontakt' },
    ],
  },
  {
    title: 'Pravno',
    links: [
      { href: routes.terms, label: 'Uslovi korišćenja' },
      { href: routes.privacy, label: 'Politika privatnosti' },
      { href: routes.cookies, label: 'Politika kolačića' },
      { href: routes.complaints, label: 'Reklamacije' },
    ],
  },
];
