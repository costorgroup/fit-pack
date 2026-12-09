import type { Route } from 'next';
import { routes } from '@/lib/routes';

export const NAV_ITEMS: ReadonlyArray<{ href: Route; label: string }> = [
  { href: routes.howItWorks, label: 'Kako funkcioniše' },
  { href: routes.mealPlans, label: 'Planovi' },
  { href: routes.weeklyMenu, label: 'Nedeljni meni' },
  { href: routes.pricing, label: 'Cene' },
  { href: routes.deliveryAreas, label: 'Zone dostave' },
  { href: routes.faq, label: 'Pitanja' },
];

/** Height of the bar; the home hero slides up underneath it by this much. */
export const HEADER_HEIGHT = 76;
