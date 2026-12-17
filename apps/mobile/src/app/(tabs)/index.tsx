import styled from '@emotion/native';
import { unwrap } from '@fitpack/api-client';
import { Alert, Button, Card } from '@fitpack/ui-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { onboardingRoute, useOnboarding, useOverview } from '@/lib/plan';
import { formatInstant, formatLocalDate, timeUntil } from '@fitpack/contracts';
import { AnnouncementBanners } from '@/components/custom/announcement-banners';
import { NutritionReminder } from '@/components/custom/nutrition-reminder';
import { QuoteSummary } from '@/components/custom/quote-summary';
import { personName, useHousehold } from '@/lib/household';

const SGreeting = styled.Text(({ theme }) => ({
  fontSize: theme.typography.sizesNumber['3xl'],
  ...theme.typography.display.bold,
  letterSpacing: theme.typography.letterSpacing.tightNumber,
  color: theme.colors.text.primary,
}));

const SCardTitle = styled.Text(({ theme }) => ({
  fontSize: theme.typography.sizesNumber.lg,
  ...theme.typography.display.semibold,
  color: theme.colors.text.primary,
}));

const SMuted = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));

const HomeScreen = () => {
  const auth = useAuth();
  const router = useRouter();
  const [resent, setResent] = useState(false);
  const addresses = useQuery({
    queryKey: ['me', 'addresses'],
    queryFn: () => unwrap(api.GET('/v1/me/addresses')),
    enabled: auth.status === 'signedIn',
  });
  const onboarding = useOnboarding();
  const quoteId = onboarding.data?.state === 'COMPLETE' ? onboarding.data.plan.quoteId : null;
  const quote = useQuery({
    queryKey: ['quotes', quoteId],
    queryFn: () => unwrap(api.GET('/v1/quotes/{id}', { params: { path: { id: quoteId! } } })),
    enabled: !!quoteId,
  });
  const overview = useOverview(auth.status === 'signedIn');
  const household = useHousehold();
  const member = household.active && !household.active.isOwner ? household.active : null;
  if (auth.status !== 'signedIn') return null;
  const { me } = auth;
  const address = addresses.data?.find((a) => a.isDefault);

  return (
    <Screen
      onRefresh={() =>
        void Promise.all([
          auth.reload(),
          addresses.refetch(),
          onboarding.refetch(),
          household.refetch(),
        ])
      }
      refreshing={addresses.isRefetching}
    >
      <SGreeting accessibilityRole="header">
        {member
          ? `Plan za: ${personName(member)}`
          : `Zdravo${me.displayName ? `, ${me.displayName}` : ''}!`}
      </SGreeting>
      <AnnouncementBanners />
      {!me.emailVerified ? (
        <Alert
          tone="warning"
          title="Potvrdite e-poštu"
          message={resent ? 'Poslali smo novu poruku.' : 'Potrebna je pre poručivanja.'}
          action={
            <Button
              label="Unesi kod"
              variant="secondary"
              onPress={() => {
                void api.POST('/v1/auth/resend-verification', { body: { email: me.email } });
                setResent(true);
                router.push({ pathname: '/verify', params: { email: me.email } });
              }}
            />
          }
        />
      ) : null}
      {(onboarding.data?.state ?? me.onboardingState) !== 'COMPLETE' ? (
        <Card>
          <SCardTitle>Završite podešavanje</SCardTitle>
          <SMuted>Izaberite obroke, način i termin dostave i pogledajte cenu.</SMuted>
          <Button label="Nastavi" onPress={() => router.push(onboardingRoute())} />
        </Card>
      ) : null}
      <NutritionReminder />
      {overview.data?.renewal ? (
        <Alert
          tone="info"
          title={
            overview.data.renewal.trial
              ? 'Kako vam se dopao probni dan?'
              : 'Paket se uskoro završava'
          }
          message={
            overview.data.renewal.trial
              ? 'Nastavite sa paketom od 7 ili 21 dan.'
              : `Poslednji dan sa obrocima: ${overview.data.renewal.lastDate ? formatLocalDate(overview.data.renewal.lastDate) : 'uskoro'}${overview.data.renewal.orderBy ? ` Obnovite do ${formatInstant(overview.data.renewal.orderBy)} da obroci stižu bez pauze.` : ''}`
          }
          action={
            <Button
              label={overview.data.renewal.trial ? 'Izaberi paket' : 'Obnovi'}
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/renew',
                  params: { subscription: overview.data!.renewal!.subscriptionId },
                })
              }
            />
          }
        />
      ) : null}
      {overview.data?.actionRequired ? (
        <Alert
          tone="warning"
          title="Potreban je vaš izbor"
          message={`Za ${overview.data.actionRequired} obroka nema bezbednog predloga.`}
          action={
            <Button label="Kalendar" variant="secondary" onPress={() => router.push('/calendar')} />
          }
        />
      ) : null}
      {overview.data?.subscription ? (
        <Card>
          <SCardTitle>Sledeći rok i dostava</SCardTitle>
          <SMuted>
            {overview.data.nextCutoff
              ? `Izmene do ${formatInstant(overview.data.nextCutoff.cutoffAt)} (${timeUntil(overview.data.nextCutoff.cutoffAt)}) za ${formatLocalDate(overview.data.nextCutoff.date)}`
              : 'Nema otvorenih dana.'}
          </SMuted>
          <SMuted>
            {overview.data.nextDelivery
              ? `Dostava ${formatLocalDate(overview.data.nextDelivery.deliveryDate)} · ${overview.data.nextDelivery.windowLabel}`
              : ''}
          </SMuted>
          <Button label="Izaberi obroke" onPress={() => router.push('/calendar')} />
        </Card>
      ) : quote.data ? (
        <Card>
          <SCardTitle>Vaš plan</SCardTitle>
          <SMuted>Plaćanjem aktivirate paket.</SMuted>
          <QuoteSummary quote={quote.data} maxDeliveries={2} />
          <Button
            label={overview.data?.pendingOrderId ? 'Nastavi plaćanje' : 'Nastavi na plaćanje'}
            onPress={() =>
              overview.data?.pendingOrderId
                ? router.push({
                    pathname: '/checkout/status',
                    params: { order: overview.data.pendingOrderId },
                  })
                : router.push({ pathname: '/checkout', params: { quote: quote.data!.id } })
            }
          />
        </Card>
      ) : null}
      <Card>
        <SCardTitle>Adresa dostave</SCardTitle>
        <SMuted>
          {address
            ? `${address.street} ${address.houseNumber}, ${address.cityName}`
            : 'Još niste dodali adresu.'}
        </SMuted>
      </Card>
    </Screen>
  );
};

export default HomeScreen;
