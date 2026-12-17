'use client';

import { unwrap } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { AnnouncementBanners, DashboardShell, useCookieConsent } from '@fitpack/ui-web';
import { useMutation, useQuery } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useSession, useSetSession } from '@/lib/session';
import { useThemeSync } from '@/lib/theme-sync';
import { useHousehold } from '@/lib/household';
import { NOTIFICATION_KEYS } from '../notification-center';
import { PersonSwitcher } from '../person-switcher';
import { CUSTOMER_NAV, CUSTOMER_USER_LINKS } from './data';
import { ShellLink } from './link';
import type { TAppShellProps } from './types';

const CATEGORIES = CUSTOMER_NAV.map((c) => ({ ...c, label: t(c.labelKey) }));

export const AppShell = ({ companyName, children }: TAppShellProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const { data: me } = useSession();
  useThemeSync(me);
  const household = useHousehold();
  // Account-level pages are always the signed-in customer's own.
  const showSwitcher =
    (household.data?.people.length ?? 0) > 1 &&
    !['/profile', '/household', '/support'].some((p) => pathname.startsWith(p));
  // Bell badge (ADR 033): refreshed every minute and when the tab gets focus.
  const unread = useQuery({
    queryKey: NOTIFICATION_KEYS.unread,
    queryFn: () => unwrap(api.GET('/v1/me/notifications/unread')),
    enabled: !!me,
    refetchInterval: 60_000,
  });
  // Announcements for everyone (ADR 035): maintenance, price changes, news.
  const banners = useQuery({
    queryKey: ['me', 'announcements'],
    queryFn: () => unwrap(api.GET('/v1/me/announcements')),
    enabled: !!me,
    refetchInterval: 5 * 60_000,
  });
  const consent = useCookieConsent();
  const setSession = useSetSession();
  const logout = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/auth/logout', { body: {} })),
    onSettled: () => {
      setSession(null);
      router.replace('/login');
    },
  });
  return (
    <DashboardShell
      companyName={companyName}
      categories={CATEGORIES}
      pathname={pathname}
      linkComponent={ShellLink}
      homeHref="/dashboard"
      navLabel="Glavna navigacija"
      mobileNav="tabs"
      contentMaxWidth={1120}
      subnavMinItems={2}
      user={me ? { name: me.displayName ?? me.email, email: me.email } : null}
      userLinks={CUSTOMER_USER_LINKS}
      userActions={[
        {
          key: 'cookies',
          label: t('cookies.settings'),
          icon: 'cookie',
          onClick: consent.openPreferences,
        },
      ]}
      onLogout={() => logout.mutate()}
      banner={
        showSwitcher || banners.data?.length ? (
          <>
            <AnnouncementBanners items={banners.data ?? []} />
            {showSwitcher && <PersonSwitcher />}
          </>
        ) : undefined
      }
      notifications={me ? { href: '/notifications', unread: unread.data?.unread ?? 0 } : undefined}
    >
      {children}
    </DashboardShell>
  );
};
