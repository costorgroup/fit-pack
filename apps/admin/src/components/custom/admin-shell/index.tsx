'use client';

import { unwrap } from '@fitpack/api-client';
import { ICON_PATHS } from '@fitpack/theme';
import {
  Alert,
  AnnouncementBanners,
  DashboardShell,
  type TDashboardCategory,
  useCookieConsent,
} from '@fitpack/ui-web';
import { t } from '@fitpack/i18n';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useCan, useSession, useSetSession } from '@/lib/session';
import { ACCOUNT_NAV, ADMIN_NAV } from './data';
import { ShellLink } from './link';
import type { TAdminShellProps } from './types';

const USER_LINKS = [{ href: '/account', label: 'Moj nalog', icon: ICON_PATHS.profile }];

export const AdminShell = ({ companyName, children }: TAdminShellProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const can = useCan();
  const { data: me } = useSession();
  const setSession = useSetSession();
  const consent = useCookieConsent();
  // Announcements for staff (ADR 035).
  const banners = useQuery({
    queryKey: ['me', 'announcements'],
    queryFn: () => unwrap(api.GET('/v1/me/announcements')),
    enabled: !!me && !me.mfaEnrollmentRequired,
    refetchInterval: 5 * 60_000,
  });
  // Present only outside production with the development email adapter (ADR 004).
  const devMailbox = useQuery({
    queryKey: ['dev-mailbox', 'available'],
    queryFn: async () =>
      (await api.GET('/v1/dev/mailbox', { params: { query: { to: 'probe@invalid' } } })).response
        .ok,
    staleTime: Infinity,
    retry: false,
  });
  // Present only outside production with the development push adapter (ADR 021).
  const devPush = useQuery({
    queryKey: ['dev-push-inbox', 'available'],
    queryFn: async () =>
      (await api.GET('/v1/dev/push-inbox', { params: { query: { email: 'probe@invalid' } } }))
        .response.ok,
    staleTime: Infinity,
    retry: false,
  });
  const logout = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/auth/logout', { body: {} })),
    onSettled: () => {
      setSession(null);
      router.replace('/login');
    },
  });
  // A convenience only: the API authorizes every request.
  const categories: TDashboardCategory[] = [
    ...ADMIN_NAV,
    ...(devMailbox.data || devPush.data
      ? [
          {
            key: 'dev',
            title: 'Razvoj',
            icon: ICON_PATHS.code,
            items: [
              ...(devMailbox.data
                ? [{ href: '/dev-mailbox' as Route, label: 'Razvojno sanduče' }]
                : []),
              ...(devPush.data
                ? [{ href: '/dev-push' as Route, label: 'Razvojna obaveštenja' }]
                : []),
            ],
          },
        ]
      : []),
    ACCOUNT_NAV,
  ]
    .map((group) => ({
      key: group.key,
      label: group.title,
      icon: group.icon,
      items: group.items.filter((item) => can('permission' in item ? item.permission : undefined)),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <DashboardShell
      companyName={companyName}
      suffix="Admin"
      categories={categories}
      pathname={pathname}
      linkComponent={ShellLink}
      homeHref="/dashboard"
      navLabel="Moduli"
      user={me ? { name: me.displayName ?? me.email, email: me.email } : null}
      userLinks={USER_LINKS}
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
        me?.mfaEnrollmentRequired || banners.data?.length ? (
          <>
            {me?.mfaEnrollmentRequired && (
              <Alert tone="warning" title="Potrebna je potvrda u dva koraka">
                Pre rada u administraciji uključite aplikaciju za potvrdu na stranici{' '}
                <a href="/account/two-step">Moj nalog → Potvrda u dva koraka</a>.
              </Alert>
            )}
            <AnnouncementBanners items={banners.data ?? []} />
          </>
        ) : undefined
      }
    >
      {children}
    </DashboardShell>
  );
};
