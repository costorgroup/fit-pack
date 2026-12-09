'use client';

import { ApiError, unwrap } from '@fitpack/api-client';
import { Alert, Button, ButtonLink, Card, Checkbox, RadioGroup, Skeleton } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { ONBOARDING_KEY } from '@/lib/plan';
import { QuoteSummary } from '../quote-summary';
import { SLayout, SMuted, SStack, STitle } from './styles';

/**
 * Checkout from a server quote (spec §13): only methods the API lists as eligible, explicit
 * terms (and cash-on-delivery) acceptance, one Idempotency-Key per page so a double click or
 * a retry never creates two orders.
 */
export const CheckoutForm = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const onboarding = useQuery({
    queryKey: ONBOARDING_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/onboarding')),
  });
  const quoteId = useSearchParams().get('quote') ?? onboarding.data?.plan.quoteId ?? null;
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [method, setMethod] = useState('');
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
    onSuccess: (q) => router.replace(`/checkout?quote=${q.id}` as Route),
  });
  const submit = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/checkouts', {
          params: { header: { 'Idempotency-Key': idempotencyKey } },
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
      if (result.payment?.redirectUrl) window.location.assign(result.payment.redirectUrl);
      else router.push(`/checkout/return?order=${result.order.id}` as Route);
    },
  });

  if (!quoteId && onboarding.data) {
    return (
      <Alert tone="info" action={<ButtonLink href="/onboarding">Podesi plan</ButtonLink>}>
        Prvo podesite plan i izračunajte ponudu.
      </Alert>
    );
  }
  if (quote.isPending || onboarding.isPending) return <Skeleton height={400} />;
  if (quote.isError) return <Alert tone="danger">{apiErrorText(quote.error)}</Alert>;

  const data = quote.data;
  const expired = new Date(data.expiresAt) <= new Date();
  const outdated =
    expired ||
    (submit.error instanceof ApiError &&
      (submit.error.code === 'QUOTE_EXPIRED' || submit.error.code === 'CONFLICT'));
  const options = methods.data ?? [];

  return (
    <SLayout>
      <Card as="section" padding="lg" aria-labelledby="checkout-summary">
        <SStack>
          <STitle id="checkout-summary">Plaćanje</STitle>
          <QuoteSummary quote={data} maxDeliveries={3} />
        </SStack>
      </Card>
      <Card as="section" padding="lg" aria-label="Način plaćanja">
        <form
          method="post"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit.mutate();
          }}
        >
          <SStack>
            {outdated && (
              <Alert
                tone="warning"
                title="Ponuda je istekla ili se promenila"
                action={
                  <Button
                    variant="secondary"
                    onClick={() => requote.mutate()}
                    loading={requote.isPending}
                  >
                    Izračunaj ponovo
                  </Button>
                }
              >
                Cene i raspored proveravamo neposredno pre plaćanja.
              </Alert>
            )}
            {submit.isError && !outdated && (
              <Alert tone="danger">{apiErrorText(submit.error)}</Alert>
            )}
            {!data.canProceedToCheckout && (
              <Alert tone="danger">Ova ponuda ima prepreke za poručivanje (pogledajte levo).</Alert>
            )}
            {methods.isSuccess && options.length === 0 && (
              <Alert tone="warning">Plaćanje trenutno nije omogućeno. Pokušajte kasnije.</Alert>
            )}
            <RadioGroup
              legend="Način plaćanja"
              variant="cards"
              value={method}
              onChange={setMethod}
              options={options.map((o) => ({
                value: o.method,
                label: o.label,
                description: o.eligible
                  ? `${o.description}${o.providerLabel ? ` · ${o.providerLabel}` : ''}`
                  : (o.reason ?? 'Nije dostupno'),
                disabled: !o.eligible,
              }))}
            />
            {method === 'COD' && (
              <Checkbox
                label="Platiću gotovinom dostavljaču pri prvoj dostavi. Razumem da se porudžbina ne smatra plaćenom dok novac ne bude predat."
                checked={cod}
                onChange={(e) => setCod(e.target.checked)}
              />
            )}
            <Checkbox
              label="Prihvatam uslove prodaje, otkazivanja i reklamacija (nacrt — u pravnoj proveri)."
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
            />
            <Button
              type="submit"
              size="lg"
              loading={submit.isPending}
              disabled={
                !method ||
                !terms ||
                (method === 'COD' && !cod) ||
                outdated ||
                !data.canProceedToCheckout
              }
            >
              {method === 'COD' ? 'Potvrdi porudžbinu' : 'Nastavi na plaćanje'}
            </Button>
            <SMuted>
              Kartica i IPS idu preko zaštićene stranice pružaoca plaćanja; podatke o kartici ne
              čuvamo. U razvoju se koristi razvojni pružalac — novac se ne prenosi.
            </SMuted>
          </SStack>
        </form>
      </Card>
    </SLayout>
  );
};
