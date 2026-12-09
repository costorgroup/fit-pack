import type { ReactNode } from 'react';
import type { TSettingsPage } from '../settings-list/data';
import { AboutPage } from './about';
import { AccountPage } from './account';
import { AppearancePage } from './appearance';
import { NotificationsPage } from './notifications';
import { OrdersPage } from './orders';
import { PrivacyPage } from './privacy';
import { SecurityPage } from './security';

/** One component per /settings/[page]. */
export const SETTINGS_PAGE_COMPONENTS: Record<TSettingsPage, () => ReactNode> = {
  account: AccountPage,
  security: SecurityPage,
  orders: OrdersPage,
  notifications: NotificationsPage,
  appearance: AppearancePage,
  privacy: PrivacyPage,
  about: AboutPage,
};
