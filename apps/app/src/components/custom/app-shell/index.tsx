'use client';

import { unwrap } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { DashboardShell } from '@fitpack/ui-web';
import { useMutation } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useSession, useSetSession } from '@/lib/session';
import { useThemeSync } from '@/lib/theme-sync';
import { useHousehold } from '@/lib/household';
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
      onLogout={() => logout.mutate()}
      banner={showSwitcher ? <PersonSwitcher /> : undefined}
    >
      {children}
    </DashboardShell>
  );
};
