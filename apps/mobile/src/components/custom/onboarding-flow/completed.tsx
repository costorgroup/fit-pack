import { unwrap } from '@fitpack/api-client';
import { Button } from '@fitpack/ui-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { QuoteSummary } from '../quote-summary';
import { WizardStep } from '../wizard-step';

/** Every step is done but the plan is not paid yet. */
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
      onSubmit={() => quoteId && router.push({ pathname: '/checkout', params: { quote: quoteId } })}
      secondary={
        <Button
          label="Na početnu"
          variant="secondary"
          fullWidth
          onPress={() => router.replace('/')}
        />
      }
    >
      {quote.data ? <QuoteSummary quote={quote.data} /> : null}
    </WizardStep>
  );
};
