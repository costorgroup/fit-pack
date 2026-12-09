import type { Route } from 'next';
import { siteEnv } from './env';

/** Type-safe internal routes (validated by Next `typedRoutes`) and external app links. */
export const routes = {
  home: '/',
  howItWorks: '/how-it-works',
  mealPlans: '/meal-plans',
  pricing: '/pricing',
  weeklyMenu: '/weekly-menu',
  meal: (slug: string) => `/meals/${encodeURIComponent(slug)}` as Route,
  about: '/about',
  deliveryAreas: '/delivery-areas',
  faq: '/faq',
  blog: '/blog',
  contact: '/contact',
  terms: '/terms',
  privacy: '/privacy',
  cookies: '/cookies',
  complaints: '/complaints',
  allergens: '/allergens',
  foodSafety: '/food-safety',
} as const satisfies Record<string, Route | ((...args: string[]) => Route)>;

export const externalRoutes = {
  register: `${siteEnv.webAppUrl}/register`,
  login: `${siteEnv.webAppUrl}/login`,
} as const;
