import { unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate, timeUntil } from '@fitpack/contracts';
import { Alert, Button } from '@fitpack/ui-native';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { SHint, SLead, STitle } from '@/components/custom/form-layout';
import { OptionCards } from '@/components/custom/option-cards';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

/**
 * Renewal on the phone (ADR 030): until when to renew without a pause, 7 or 21 days at
 * today's prices (a changed price is said plainly), then the usual checkout.
 */
const RenewScreen = () => {
  const router = useRouter();
  const { subscription = '' } = useLocalSearchParams<{ subscription?: string }>();
  const renewal = useQuery({
    queryKey: ['me', 'renewal', subscription],
    queryFn: () =>
      unwrap(
        api.GET('/v1/me/subscriptions/{id}/renewal', { params: { path: { id: subscription } } }),
      ),
    enabled: /^[0-9a-f-]{36}$/.test(subscription),
  });
  const data = renewal.data;
  const [picked, setPicked] = useState('');
  const durationId = picked || data?.options.find((o) => o.current)?.durationId || '';
  const renew = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/subscriptions/{id}/renewal', {
          params: { path: { id: subscription } },
          body: { durationId },
        }),
      ),
    onSuccess: (quote) => router.push({ pathname: '/checkout', params: { quote: quote.id } }),
  });

  if (renewal.isPending && renewal.fetchStatus !== 'idle') {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <Alert
          tone="danger"
          message={renewal.error ? errorMessage(renewal.error) : 'Nedostaje paket za obnovu.'}
        />
      </Screen>
    );
  }
  return (
    <Screen>
      <STitle accessibilityRole="header">
        {data.trial ? 'Nastavite posle probnog dana' : 'Obnova paketa'}
      </STitle>
      <SLead>
        {data.packageName}
        {data.lastDate ? ` · poslednji dan sa obrocima ${formatLocalDate(data.lastDate)}` : ''}
      </SLead>
      {data.renewedBy ? (
        <Alert
          tone="success"
          title="Paket je već obnovljen"
          message={`Porudžbina ${data.renewedBy.orderNumber}.`}
          action={
            <Button label="Kalendar" variant="secondary" onPress={() => router.push('/calendar')} />
          }
        />
      ) : null}
      {!data.renewedBy && !data.canRenew ? (
        <Alert tone="info" message={data.reason ?? 'Obnova trenutno nije moguća.'} />
      ) : null}
      {data.canRenew ? (
        <>
          <Alert
            tone={data.orderBy ? 'info' : 'warning'}
            title={data.orderBy ? `Obnovite do ${formatInstant(data.orderBy)}` : undefined}
            message={
              data.orderBy
                ? `Tada obroci stižu bez pauze, od ${formatLocalDate(data.nextStartDate!)} (${timeUntil(data.orderBy)}).`
                : 'Rok za nastavak bez pauze je prošao: novi period počinje prvog slobodnog dana posle porudžbine.'
            }
          />
          <OptionCards
            legend="Sledeći period"
            value={durationId}
            onChange={setPicked}
            options={data.options.map((o) => {
              const changed = o.previousAmount !== null && o.previousAmount !== o.grossAmount;
              return {
                value: o.durationId,
                label: o.label,
                description: [
                  `${o.mealDays} dana sa obrocima${o.current ? ' · kao do sada' : ''}`,
                  changed
                    ? `Cena je promenjena: bila je ${formatRsd(o.previousAmount!)}, sada ${formatRsd(o.grossAmount)}.`
                    : null,
                ]
                  .filter(Boolean)
                  .join('\n'),
                meta: formatRsd(o.grossAmount),
                illustration: 'calendar',
              };
            })}
          />
          <SHint>
            Isti obroci, porcija, dani, dostava i adresa kao do sada. Tačan iznos vidite na sledećem
            koraku. Sledeći period plaća se po ceni važećoj u trenutku obnove.
          </SHint>
          {renew.error ? <Alert tone="danger" message={errorMessage(renew.error)} /> : null}
          <Button
            label="Nastavi na plaćanje"
            onPress={() => renew.mutate()}
            loading={renew.isPending}
            disabled={!durationId}
          />
        </>
      ) : null}
    </Screen>
  );
};

export default RenewScreen;
