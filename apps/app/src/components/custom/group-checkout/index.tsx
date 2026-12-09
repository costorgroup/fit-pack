'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Button, ButtonLink, Card, Checkbox, RadioGroup, Skeleton } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { HOUSEHOLD_KEY, useHousehold } from '@/lib/household';
import { personName } from '../person-switcher';
import { SItem, SList, SPage, STotal } from './styles';

type TMethod = 'CARD' | 'IPS' | 'COD';

/** "Plati za sve": one payment, one order (and plan) per person (ADR 019). */
export const GroupCheckout = () => {
  const queryClient = useQueryClient();
  const household = useHousehold();
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [method, setMethod] = useState<TMethod>('CARD');
  const [terms, setTerms] = useState(false);
  const [cod, setCod] = useState(false);
  const [key] = useState(() => crypto.randomUUID());
  const ready = (household.data?.people ?? []).filter((p) => p.readyQuote);
  const selected = chosen ?? ready.map((p) => p.id);
  const total = ready
    .filter((p) => selected.includes(p.id))
    .reduce((sum, p) => sum + Number(p.readyQuote!.totalAmount), 0);

  const pay = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/checkouts/household', {
          params: { header: { 'Idempotency-Key': key } },
          body: {
            items: ready
              .filter((p) => selected.includes(p.id))
              .map((p) => ({
                personId: p.isOwner ? null : p.id,
                quoteId: p.readyQuote!.quoteId,
              })),
            paymentMethod: method,
            acceptTerms: true,
            ...(method === 'COD' ? { acceptCashOnDelivery: true } : {}),
          },
        }),
      ),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: HOUSEHOLD_KEY });
      if (result.payment?.redirectUrl) window.location.assign(result.payment.redirectUrl);
    },
  });

  if (household.isPending) return <Skeleton height={320} />;
  if (pay.data && !pay.data.payment) {
    return (
      <SPage>
        <h1>Porudžbine su potvrđene</h1>
        <Alert tone="success">
          {pay.data.orders.length} plana plaćate gotovinom pri dostavi. Svaka osoba ima svoj
          kalendar.
        </Alert>
        <ButtonLink href="/household">Domaćinstvo</ButtonLink>
      </SPage>
    );
  }
  return (
    <SPage>
      <h1>Plati za sve</h1>
      {ready.length === 0 ? (
        <Alert tone="info" title="Nema planova spremnih za plaćanje">
          Kada podesite plan za osobu (poslednji korak „Potvrdi i plati“), pojaviće se ovde.
        </Alert>
      ) : (
        <Card padding="lg">
          <SList>
            {ready.map((p) => (
              <SItem key={p.id}>
                <Checkbox
                  label={`${personName(p)} · ${p.readyQuote!.consumptionDays} dana`}
                  checked={selected.includes(p.id)}
                  onChange={(e) =>
                    setChosen(
                      e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id),
                    )
                  }
                />
                <b>{formatRsd(p.readyQuote!.totalAmount)}</b>
              </SItem>
            ))}
          </SList>
          <STotal>
            <span>Ukupno</span>
            <span>{formatRsd(total.toFixed(2))}</span>
          </STotal>
        </Card>
      )}
      {ready.length > 0 && (
        <>
          <RadioGroup
            legend="Način plaćanja"
            variant="cards"
            value={method}
            onChange={(v) => setMethod(v as TMethod)}
            options={[
              { value: 'CARD', label: 'Platna kartica', description: 'Jedno plaćanje za sve.' },
              { value: 'IPS', label: 'IPS', description: 'Jedno plaćanje za sve.' },
              {
                value: 'COD',
                label: 'Gotovina pri dostavi',
                description: 'Samo za kraće pakete; proverava se za svaku osobu.',
              },
            ]}
          />
          {method === 'COD' && (
            <Checkbox
              label="Platiću gotovinom pri dostavi za sve izabrane osobe."
              checked={cod}
              onChange={(e) => setCod(e.target.checked)}
            />
          )}
          <Checkbox
            label="Prihvatam uslove prodaje, otkazivanja i reklamacija (nacrt — u pravnoj proveri)."
            checked={terms}
            onChange={(e) => setTerms(e.target.checked)}
          />
          {pay.isError && <Alert tone="danger">{apiErrorText(pay.error)}</Alert>}
          <Button
            size="lg"
            onClick={() => pay.mutate()}
            loading={pay.isPending}
            disabled={selected.length === 0 || !terms || (method === 'COD' && !cod)}
          >
            {method === 'COD' ? 'Potvrdi porudžbine' : `Plati ${formatRsd(total.toFixed(2))}`}
          </Button>
        </>
      )}
    </SPage>
  );
};
