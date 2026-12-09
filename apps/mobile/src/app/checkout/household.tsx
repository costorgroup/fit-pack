import { unwrap } from '@fitpack/api-client';
import { Alert, Button, Card, Checkbox, RadioGroup } from '@fitpack/ui-native';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking } from 'react-native';
import { SFact, SLead, SStrong, STitle } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { HOUSEHOLD_KEY, personName, useHousehold } from '@/lib/household';
import { groupFrom, newIdempotencyKey } from '@/lib/plan';

type TMethod = 'CARD' | 'IPS' | 'COD';
const METHODS = [
  { value: 'CARD', label: 'Platna kartica', description: 'Jedno plaćanje za sve.' },
  { value: 'IPS', label: 'IPS', description: 'Jedno plaćanje za sve.' },
  {
    value: 'COD',
    label: 'Gotovina pri dostavi',
    description: 'Samo za kraće pakete; proverava se za svaku osobu.',
  },
];

/** "Plati za sve" (ADR 019): one payment, one order and plan per person. */
const GroupCheckoutScreen = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const household = useHousehold();
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [method, setMethod] = useState<TMethod>('CARD');
  const [terms, setTerms] = useState(false);
  const [cod, setCod] = useState(false);
  const [key] = useState(newIdempotencyKey);
  const ready = (household.data?.people ?? []).filter((p) => p.readyQuote);
  const selected = chosen ?? ready.map((p) => p.id);
  const items = ready.filter((p) => selected.includes(p.id));
  const total = items.reduce((sum, p) => sum + Number(p.readyQuote!.totalAmount), 0);

  const pay = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/checkouts/household', {
          params: { header: { 'Idempotency-Key': key } },
          body: {
            items: items.map((p) => ({
              personId: p.isOwner ? null : p.id,
              quoteId: p.readyQuote!.quoteId,
            })),
            paymentMethod: method,
            acceptTerms: true,
            ...(method === 'COD' ? { acceptCashOnDelivery: true } : {}),
          },
        }),
      ),
    onSuccess: async (result) => {
      void queryClient.invalidateQueries({ queryKey: HOUSEHOLD_KEY });
      const url = result.payment?.redirectUrl;
      if (!url || !result.payment) return;
      if (url.includes('/checkout/dev-pay') && groupFrom(url))
        router.replace({
          pathname: '/checkout/dev-pay',
          params: { group: result.payment.groupId },
        });
      else {
        await Linking.openURL(url);
        router.replace({ pathname: '/checkout/status', params: { group: result.payment.groupId } });
      }
    },
  });

  if (household.isPending)
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  if (pay.data && !pay.data.payment)
    return (
      <Screen>
        <STitle accessibilityRole="header">Porudžbine su potvrđene</STitle>
        <Alert
          tone="success"
          message={`Planove (${pay.data.orders.length}) plaćate gotovinom pri dostavi. Svaka osoba ima svoj kalendar.`}
        />
        <Button label="Domaćinstvo" fullWidth onPress={() => router.dismissTo('/household')} />
      </Screen>
    );

  return (
    <Screen>
      <STitle accessibilityRole="header">Plati za sve</STitle>
      {ready.length === 0 ? (
        <Alert
          tone="info"
          title="Nema planova spremnih za plaćanje"
          message="Kada podesite plan za osobu (poslednji korak „Potvrdi i plati”), pojaviće se ovde."
        />
      ) : (
        <>
          <SLead>Za svaku osobu pravimo posebnu porudžbinu; plaćate jednom.</SLead>
          <Card>
            {ready.map((p) => (
              <SFact key={p.id}>
                <Checkbox
                  label={`${personName(p)} · ${p.readyQuote!.consumptionDays} dana`}
                  checked={selected.includes(p.id)}
                  onChange={(on) =>
                    setChosen(on ? [...selected, p.id] : selected.filter((id) => id !== p.id))
                  }
                />
                <SStrong>{formatRsd(p.readyQuote!.totalAmount)}</SStrong>
              </SFact>
            ))}
            <SFact>
              <SStrong>Ukupno</SStrong>
              <SStrong>{formatRsd(total.toFixed(2))}</SStrong>
            </SFact>
          </Card>
          <RadioGroup
            legend="Način plaćanja"
            variant="cards"
            value={method}
            onChange={(v) => setMethod(v as TMethod)}
            options={METHODS}
          />
          {method === 'COD' ? (
            <Checkbox
              label="Platiću gotovinom pri dostavi za sve izabrane osobe."
              checked={cod}
              onChange={setCod}
            />
          ) : null}
          <Checkbox
            label="Prihvatam uslove prodaje, otkazivanja i reklamacija (nacrt — u pravnoj proveri)."
            checked={terms}
            onChange={setTerms}
          />
          {pay.isError ? <Alert tone="danger" message={errorMessage(pay.error)} /> : null}
          <Button
            label={method === 'COD' ? 'Potvrdi porudžbine' : `Plati ${formatRsd(total.toFixed(2))}`}
            size="lg"
            fullWidth
            loading={pay.isPending}
            disabled={items.length === 0 || !terms || (method === 'COD' && !cod)}
            onPress={() => pay.mutate()}
          />
        </>
      )}
    </Screen>
  );
};

export default GroupCheckoutScreen;
