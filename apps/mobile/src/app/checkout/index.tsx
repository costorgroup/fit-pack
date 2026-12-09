import { unwrap } from '@fitpack/api-client';
import { Alert, Button, Checkbox, RadioGroup } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { QuoteSummary } from '@/components/custom/quote-summary';
import { WizardScreen } from '@/components/custom/wizard-screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { intentFrom, newIdempotencyKey, useOnboarding } from '@/lib/plan';

/** Checkout on the phone: same API as the web app, one Idempotency-Key per attempt. */
const CheckoutScreen = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ quote?: string }>();
  const onboarding = useOnboarding();
  const quoteId = params.quote ?? onboarding.data?.plan.quoteId ?? null;
  const [key] = useState(newIdempotencyKey);
  const [method, setMethod] = useState<string | null>(null);
  const [terms, setTerms] = useState(false);
  const [cod, setCod] = useState(false);
  const quote = useQuery({
    queryKey: ['quotes', quoteId],
    queryFn: () => unwrap(api.GET('/v1/quotes/{id}', { params: { path: { id: quoteId! } } })),
    enabled: !!quoteId,
  });
  const methods = useQuery({
    queryKey: ['me', 'payment-methods', quoteId],
    queryFn: () =>
      unwrap(api.GET('/v1/me/payment-methods', { params: { query: { quoteId: quoteId! } } })),
    enabled: !!quoteId,
  });
  const requote = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/me/onboarding/quote')),
    onSuccess: (q) => router.setParams({ quote: q.id }),
  });
  const submit = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/checkouts', {
          params: { header: { 'Idempotency-Key': key } },
          body: {
            quoteId: quoteId!,
            paymentMethod: method as 'CARD' | 'IPS' | 'COD',
            acceptTerms: terms,
            acceptCashOnDelivery: method === 'COD' ? cod : undefined,
          },
        }),
      ),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      const url = result.payment?.redirectUrl;
      const devIntent = url ? intentFrom(url) : null;
      if (url && url.includes('/checkout/dev-pay') && devIntent) {
        router.replace({ pathname: '/checkout/dev-pay', params: { intent: devIntent } });
      } else {
        if (url) await Linking.openURL(url);
        router.replace({ pathname: '/checkout/status', params: { order: result.order.id } });
      }
    },
  });
  const expired = quote.data ? new Date(quote.data.expiresAt) <= new Date() : false;
  return (
    <WizardScreen
      step={6}
      title="Plaćanje"
      loading={quote.isPending || methods.isPending}
      error={
        submit.isError
          ? errorMessage(submit.error)
          : quote.isError
            ? errorMessage(quote.error)
            : null
      }
      submitLabel={method === 'COD' ? 'Potvrdi porudžbinu' : 'Nastavi na plaćanje'}
      submitting={submit.isPending}
      submitDisabled={
        !method ||
        !terms ||
        (method === 'COD' && !cod) ||
        expired ||
        !quote.data?.canProceedToCheckout
      }
      onSubmit={() => submit.mutate()}
    >
      {expired ? (
        <Alert
          tone="warning"
          title="Ponuda je istekla"
          action={
            <Button
              label="Izračunaj ponovo"
              variant="secondary"
              onPress={() => requote.mutate()}
              loading={requote.isPending}
            />
          }
        />
      ) : null}
      {quote.data ? <QuoteSummary quote={quote.data} maxDeliveries={2} /> : null}
      <RadioGroup
        legend="Način plaćanja"
        variant="cards"
        value={method}
        onChange={setMethod}
        options={(methods.data ?? []).map((o) => ({
          value: o.method,
          label: o.label,
          description: o.eligible
            ? `${o.description}${o.providerLabel ? ` · ${o.providerLabel}` : ''}`
            : (o.reason ?? 'Nije dostupno'),
          disabled: !o.eligible,
        }))}
      />
      {method === 'COD' ? (
        <Checkbox
          label="Platiću gotovinom dostavljaču pri prvoj dostavi."
          checked={cod}
          onChange={setCod}
        />
      ) : null}
      <Checkbox
        label="Prihvatam uslove prodaje, otkazivanja i reklamacija (nacrt)."
        checked={terms}
        onChange={setTerms}
      />
    </WizardScreen>
  );
};

export default CheckoutScreen;
