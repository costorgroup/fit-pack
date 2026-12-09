import type { TDashboardCategory, TDashboardNavItem } from './types';

export const RAIL_WIDTH = 84;
export const SUBNAV_WIDTH = 248;
export const TAB_BAR_HEIGHT = 68;

const matches = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** The most specific nav item for the path (`/orders/123` → `/orders`) and its category. */
export const findActive = (
  categories: readonly TDashboardCategory[],
  pathname: string,
): { category: TDashboardCategory | null; item: TDashboardNavItem | null } => {
  let best: { category: TDashboardCategory; item: TDashboardNavItem } | null = null;
  for (const category of categories) {
    for (const item of category.items) {
      if (matches(pathname, item.href) && (!best || item.href.length > best.item.href.length)) {
        best = { category, item };
      }
    }
  }
  return best ?? { category: null, item: null };
};

export const initials = (name: string) =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
