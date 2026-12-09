'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Button, ButtonLink, Card } from '@fitpack/ui-web';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { homeFor } from '@/lib/routes';
import { useHousehold } from '@/lib/household';
import { useSession } from '@/lib/session';
import { NutritionReminder } from '../nutrition-reminder';
import { OverviewBanner } from '../overview-banner';
import { QuoteSummary } from '../quote-summary';
import { SCardTitle, SGreeting, SMuted, SStack } from './styles';

export const DashboardOverview = () => {
  const { data: me } = useSession();
  const household = useHousehold();
  const addresses = useQuery({
    queryKey: ['me', 'addresses'],
    queryFn: () => unwrap(api.GET('/v1/me/addresses')),
  });
  const onboarding = useQuery({
    queryKey: ['me', 'onboarding'],
    queryFn: () => unwrap(api.GET('/v1/me/onboarding')),
  });
  const quoteId = onboarding.data?.state === 'COMPLETE' ? onboarding.data.plan.quoteId : null;
  const quote = useQuery({
    queryKey: ['quotes', quoteId],
    queryFn: () => unwrap(api.GET('/v1/quotes/{id}', { params: { path: { id: quoteId! } } })),
    enabled: !!quoteId,
  });
  const overview = useQuery({
    queryKey: ['me', 'overview'],
    queryFn: () => unwrap(api.GET('/v1/me/overview')),
  });
  const resend = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/auth/resend-verification', { body: { email: me!.email } })),
  });
  if (!me) return null;
  const defaultAddress = addresses.data?.find((a) => a.isDefault);

  return (
    <SStack>
      <SGreeting>
        {household.active && !household.active.isOwner
          ? `Plan za: ${household.active.displayName ?? 'člana domaćinstva'}`
          : `Zdravo${me.displayName ? `, ${me.displayName}` : ''}!`}
      </SGreeting>
      <NutritionReminder />
      {!me.emailVerified && (
        <Alert
          tone="warning"
          title="Potvrdite e-poštu"
          action={
            resend.isSuccess ? (
              <span>Poslali smo novu poruku.</span>
            ) : (
              <Button
                variant="secondary"
                onClick={() => resend.mutate()}
                loading={resend.isPending}
              >
                Pošalji ponovo
              </Button>
            )
          }
        >
          Potvrda je potrebna pre poručivanja. Proverite poštu ({me.email}).
        </Alert>
      )}
      {homeFor(me.onboardingState) === '/onboarding' && (
        <Card as="section">
          <SCardTitle>Završite podešavanje</SCardTitle>
          <SMuted>Izaberite obroke, način i termin dostave i pogledajte cenu.</SMuted>
          <ButtonLink href="/onboarding">Nastavi podešavanje</ButtonLink>
        </Card>
      )}
      <Card as="section">
        <SCardTitle>Adresa dostave</SCardTitle>
        <SMuted>
          {defaultAddress
            ? `${defaultAddress.street} ${defaultAddress.houseNumber}, ${defaultAddress.cityName} · ${defaultAddress.zoneName ?? ''}`
            : 'Još niste dodali adresu.'}
        </SMuted>
      </Card>
      <OverviewBanner />
      {quote.data && !overview.data?.subscription && !overview.data?.pendingOrderId && (
        <Card as="section">
          <SCardTitle>Vaš plan</SCardTitle>
          <SMuted>Plan je sačuvan. Plaćanjem aktivirate paket.</SMuted>
          <QuoteSummary quote={quote.data} maxDeliveries={2} />
          <ButtonLink href={`/checkout?quote=${quote.data.id}`}>Nastavi na plaćanje</ButtonLink>
        </Card>
      )}
    </SStack>
  );
};
