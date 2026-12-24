import type { TIconName } from '@fitpack/theme';
import type { ComponentType, ReactNode } from 'react';

export type TDashboardLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
  'aria-current'?: 'page';
  'aria-label'?: string;
};

/** The app's router link (Next `Link`), so navigation stays client-side and typed there. */
export type TDashboardLink = ComponentType<TDashboardLinkProps>;

export type TDashboardNavItem = {
  href: string;
  label: string;
  /** Heading above the first page of a group (long categories only). */
  group?: string;
};

export type TDashboardCategory = {
  key: string;
  label: string;
  /** 24×24 stroke path (`ICON_PATHS` from `@fitpack/theme`). */
  icon: string;
  items: readonly TDashboardNavItem[];
  /** Left out of the rail; reachable from elsewhere (own account in the user menu). */
  hideInRail?: boolean;
};

export type TDashboardUser = { name: string; email: string };

/** A button in the user menu (e.g. cookie settings), next to the links. */
export type TDashboardUserAction = {
  key: string;
  label: string;
  icon: TIconName;
  onClick: () => void;
};

export type TDashboardShellProps = {
  companyName: string;
  /** Pill after the name on phones, e.g. "Admin". */
  suffix?: string;
  categories: readonly TDashboardCategory[];
  pathname: string;
  linkComponent: TDashboardLink;
  homeHref: string;
  user?: TDashboardUser | null;
  /** Extra links in the user menu (account, security…). */
  userLinks?: readonly (TDashboardNavItem & { icon?: string })[];
  /** Extra actions in the user menu, e.g. cookie settings (screens without a footer). */
  userActions?: readonly TDashboardUserAction[];
  onLogout?: () => void;
  /**
   * Phones: `drawer` opens rail + sub-navigation from a menu button (operations UIs);
   * `tabs` keeps a bottom tab bar of categories (customer app, same as the native app).
   */
  mobileNav?: 'drawer' | 'tabs';
  /** Accessible name of the category navigation. */
  navLabel?: string;
  contentMaxWidth?: number;
  /** Show the sub-navigation panel only when a category has at least this many pages. */
  subnavMinItems?: number;
  /** Shown above the page (e.g. a security notice). */
  banner?: ReactNode;
  /** Bell with the unread count (notification center, ADR 033); omitted = no bell. */
  notifications?: { href: string; unread: number };
  children: ReactNode;
};
