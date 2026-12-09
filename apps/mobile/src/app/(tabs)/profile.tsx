import styled from '@emotion/native';
import { unwrap } from '@fitpack/api-client';
import { Avatar, Badge } from '@fitpack/ui-native';
import { formatRsd } from '@fitpack/utils';
import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ConfirmDialog } from '@/components/custom/confirm-dialog';
import { Screen } from '@/components/custom/screen';
import {
  SettingsCard,
  SettingsRow,
  SettingsSearch,
  SettingsSection,
  SettingsNote,
} from '@/components/custom/settings-list';
import {
  SETTINGS_GROUPS,
  searchSettings,
  type TSettingsItem,
} from '@/components/custom/settings-list/data';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useHousehold } from '@/lib/household';
import { useOverview } from '@/lib/plan';

const SHeader = styled.View(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacingNumber[4],
}));
const SWho = styled.View({ flex: 1, gap: 4 });
const SName = styled.Text(({ theme }) => ({
  ...theme.typography.display.bold,
  fontSize: theme.typography.sizesNumber.xl,
  color: theme.colors.text.primary,
}));
const SEmail = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));
const SStats = styled.View(({ theme }) => ({
  flexDirection: 'row',
  paddingVertical: theme.spacingNumber[3],
  borderRadius: theme.radii.lgNumber,
  backgroundColor: theme.colors.surface.primary,
  borderWidth: 1,
  borderColor: theme.colors.border.subtle,
}));
const SStat = styled.Pressable({ flex: 1, alignItems: 'center', gap: 2 });
const SStatValue = styled.Text(({ theme }) => ({
  ...theme.typography.numeric.medium,
  fontSize: theme.typography.sizesNumber.lg,
  color: theme.colors.text.primary,
}));
const SStatLabel = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: 12,
  color: theme.colors.text.secondary,
}));

/**
 * Profil: who you are and a few numbers on top, then every setting grouped like a phone's
 * settings app (with search). Each row opens its own page.
 */
const ProfileScreen = () => {
  const auth = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const signedIn = auth.status === 'signedIn';
  const overview = useOverview(signedIn);
  const household = useHousehold();
  const credit = useQuery({
    queryKey: ['me', 'credit'],
    queryFn: () => unwrap(api.GET('/v1/me/credit')),
    enabled: signedIn,
  });
  const groups = useMemo(
    () =>
      SETTINGS_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((i) => !i.dev || __DEV__),
      })).filter((g) => g.items.length),
    [],
  );
  if (auth.status !== 'signedIn') return null;
  const { me } = auth;
  const results = query.trim() ? searchSettings(groups, query) : null;
  const others = Math.max(0, (household.data?.people.length ?? 1) - 1);

  const open = (item: TSettingsItem) => {
    const { target } = item;
    if ('page' in target)
      router.push({ pathname: '/settings/[page]', params: { page: target.page } });
    else if ('href' in target) router.push(target.href);
    else setConfirmLogout(true);
  };
  const stat = (label: string, value: string, href: Href) => (
    <SStat
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={() => router.push(href)}
    >
      <SStatValue>{value}</SStatValue>
      <SStatLabel>{label}</SStatLabel>
    </SStat>
  );

  return (
    <Screen>
      <SHeader>
        <Avatar name={me.displayName ?? me.email} size="lg" />
        <SWho>
          <SName numberOfLines={1}>{me.displayName ?? 'Vaš nalog'}</SName>
          <SEmail numberOfLines={1}>{me.email}</SEmail>
          {me.emailVerified ? null : <Badge label="E-pošta nije potvrđena" tone="warning" />}
        </SWho>
      </SHeader>
      <SStats>
        {stat('Plan', overview.data?.subscription ? 'Aktivan' : 'Nije aktivan', '/calendar')}
        {stat('Domaćinstvo', others ? `+${others}` : '—', '/household')}
        {stat('Kredit', credit.data ? formatRsd(credit.data.balance) : '—', {
          pathname: '/settings/[page]',
          params: { page: 'orders' },
        })}
      </SStats>

      <SettingsSearch value={query} onChange={setQuery} />

      {results ? (
        results.length ? (
          <SettingsCard>
            {results.map(({ item, group }) => (
              <SettingsRow
                key={item.key}
                icon={item.icon}
                label={item.label}
                detail={group.title}
                onPress={() => open(item)}
              />
            ))}
          </SettingsCard>
        ) : (
          <SettingsNote>Nema podešavanja za „{query.trim()}”. Probajte drugu reč.</SettingsNote>
        )
      ) : (
        <>
          {groups.map((group) => (
            <SettingsSection key={group.title} title={group.title}>
              <SettingsCard>
                {group.items.map((item) => (
                  <SettingsRow
                    key={item.key}
                    icon={item.icon}
                    label={item.label}
                    onPress={() => open(item)}
                  />
                ))}
              </SettingsCard>
            </SettingsSection>
          ))}
          <SettingsCard>
            <SettingsRow
              icon="logout"
              label="Odjavi se"
              danger
              onPress={() => setConfirmLogout(true)}
            />
          </SettingsCard>
        </>
      )}

      <ConfirmDialog
        open={confirmLogout}
        title="Odjaviti se?"
        description={`Odjavljujemo ${me.email} sa ovog telefona. Obaveštenja na ovom telefonu se isključuju.`}
        confirmLabel="Odjavi se"
        danger
        loading={leaving}
        onClose={() => setConfirmLogout(false)}
        onConfirm={() => {
          setLeaving(true);
          void auth.signOut().finally(() => setLeaving(false));
        }}
      />
    </Screen>
  );
};

export default ProfileScreen;
