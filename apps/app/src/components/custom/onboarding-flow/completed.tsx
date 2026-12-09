'use client';

import { unwrap } from '@fitpack/api-client';
import { ButtonLink } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { QuoteSummary } from '../quote-summary';
import { WizardStep } from '../wizard-step';

/** Shown when every step is done but the plan is not paid yet. */
export const CompletedScreen = ({
  quoteId,
  onBack,
}: {
  quoteId: string | null;
  onBack: () => void;
}) => {
  const router = useRouter();
  const quote = useQuery({
    queryKey: ['quotes', quoteId],
    queryFn: () => unwrap(api.GET('/v1/quotes/{id}', { params: { path: { id: quoteId! } } })),
    enabled: !!quoteId,
  });
  return (
    <WizardStep
      screenKey="complete"
      eyebrow="Sve je spremno"
      title="Plan je potvrđen!"
      hint="Paket se aktivira posle plaćanja (ili prihvatanja plaćanja gotovinom). Do tada možete da menjate korake."
      illustration="party"
      submitLabel="Nastavi na plaćanje"
      submitDisabled={!quoteId}
      onBack={onBack}
      onSubmit={(event) => {
        event.preventDefault();
        if (quoteId) router.push(`/checkout?quote=${quoteId}` as Route);
      }}
      secondary={
        <ButtonLink href="/dashboard" variant="secondary" size="lg">
          Na početnu
        </ButtonLink>
      }
    >
      {quote.data && <QuoteSummary quote={quote.data} maxDeliveries={3} />}
    </WizardStep>
  );
};
