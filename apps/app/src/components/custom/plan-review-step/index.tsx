'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Button, ButtonLink, Skeleton } from '@fitpack/ui-web';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import type { TStepProps } from '@/lib/plan';
import { useScreens } from '@/lib/wizard';
import { QuoteSummary } from '../quote-summary';
import { WizardStep } from '../wizard-step';

const SCREENS = ['review'] as const;

/** Server quote for the saved draft; confirming completes onboarding and opens checkout. */
export const PlanReviewStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(SCREENS, props);
  const router = useRouter();
  const quote = useQuery({
    queryKey: ['me', 'onboarding', 'quote', onboarding.plan],
    queryFn: () => unwrap(api.POST('/v1/me/onboarding/quote')),
    staleTime: Infinity,
    retry: false,
  });
  const confirm = useMutation({
    mutationFn: () =>
      unwrap(api.PUT('/v1/me/onboarding/steps/review', { body: { quoteId: quote.data!.id } })),
    onSuccess: (next) => {
      onDone(next);
      router.push(`/checkout?quote=${quote.data!.id}` as Route);
    },
  });
  const blocked = !quote.data || !quote.data.canProceedToCheckout;

  return (
    <WizardStep
      screenKey="review"
      eyebrow="Skoro gotovo"
      title="Pregled i cena"
      hint="Iznos računa server iz objavljenog cenovnika, isti je na sajtu i u mobilnoj aplikaciji."
      illustration="receipt"
      error={
        confirm.isError
          ? apiErrorText(confirm.error)
          : quote.isError
            ? apiErrorText(quote.error)
            : null
      }
      submitLabel="Potvrdi i plati"
      submitting={confirm.isPending}
      submitDisabled={blocked}
      onBack={screens.back}
      onSubmit={(e) => {
        e.preventDefault();
        confirm.mutate();
      }}
      secondary={
        quote.data && !quote.data.canProceedToCheckout ? (
          <ButtonLink href="/support" variant="secondary" size="lg">
            Podrška
          </ButtonLink>
        ) : undefined
      }
    >
      {quote.isPending && <Skeleton height={320} />}
      {quote.data && <QuoteSummary quote={quote.data} />}
      {quote.isError && (
        <Button variant="secondary" type="button" onClick={() => void quote.refetch()}>
          Izračunaj ponovo
        </Button>
      )}
      {quote.data?.canProceedToCheckout && (
        <Alert tone="info">
          Sledeći korak je izbor načina plaćanja. Paket se aktivira tek posle potvrđenog plaćanja
          ili prihvatanja plaćanja gotovinom.
        </Alert>
      )}
    </WizardStep>
  );
};
