'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate, timeUntil } from '@fitpack/contracts';
import { Alert, Button, ButtonLink, Skeleton } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { OptionCards } from '../option-cards';
import { SChange, SHeader, SNote, SPage } from './styles';

/**
 * Renewal (ADR 030): when the plan ends, until when to renew without a pause, 7 or 21 days at
 * today's prices (a changed price is said plainly), then the usual checkout for a quote that
 * starts right after the current plan.
 */
export const RenewalPanel = () => {
  const router = useRouter();
  const id = useSearchParams().get('subscription') ?? '';
  const renewal = useQuery({
    queryKey: ['me', 'renewal', id],
    queryFn: () =>
      unwrap(api.GET('/v1/me/subscriptions/{id}/renewal', { params: { path: { id } } })),
    enabled: /^[0-9a-f-]{36}$/.test(id),
  });
  const data = renewal.data;
  const [picked, setPicked] = useState('');
  const durationId = picked || data?.options.find((o) => o.current)?.durationId || '';
  const renew = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/subscriptions/{id}/renewal', {
          params: { path: { id } },
          body: { durationId },
        }),
      ),
    onSuccess: (quote) => router.push(`/checkout?quote=${quote.id}`),
  });

  if (!id) return <Alert tone="danger">Nedostaje paket za obnovu.</Alert>;
  if (renewal.isPending) return <Skeleton height={320} />;
  if (renewal.error || !data) {
    return <Alert tone="danger">{apiErrorText(renewal.error)}</Alert>;
  }
  return (
    <SPage>
      <SHeader>
        <h1>{data.trial ? 'Nastavite posle probnog dana' : 'Obnova paketa'}</h1>
        <p>
          {data.packageName}
          {data.lastDate && ` · poslednji dan sa obrocima ${formatLocalDate(data.lastDate)}`}
        </p>
      </SHeader>

      {data.renewedBy && (
        <Alert
          tone="success"
          title="Paket je već obnovljen"
          action={<ButtonLink href="/calendar">Kalendar</ButtonLink>}
        >
          Porudžbina {data.renewedBy.orderNumber}.
        </Alert>
      )}
      {!data.renewedBy && !data.canRenew && (
        <Alert tone="info" action={<ButtonLink href="/onboarding">Izaberi paket</ButtonLink>}>
          {data.reason}
        </Alert>
      )}

      {data.canRenew && (
        <>
          {data.orderBy ? (
            <Alert tone="info" title={`Obnovite do ${formatInstant(data.orderBy)}`}>
              Tada obroci stižu bez pauze, od {formatLocalDate(data.nextStartDate!)} (
              {timeUntil(data.orderBy)}).
            </Alert>
          ) : (
            <Alert tone="warning">
              Rok za nastavak bez pauze je prošao: novi period počinje prvog slobodnog dana posle
              porudžbine.
            </Alert>
          )}
          <OptionCards
            legend="Sledeći period"
            value={durationId}
            onChange={setPicked}
            options={data.options.map((o) => {
              const changed = o.previousAmount !== null && o.previousAmount !== o.grossAmount;
              return {
                value: o.durationId,
                label: o.label,
                description: (
                  <>
                    {o.mealDays} dana sa obrocima
                    {o.current && ' · kao do sada'}
                    {changed && (
                      <SChange>
                        Cena je promenjena: bila je {formatRsd(o.previousAmount!)}, sada{' '}
                        {formatRsd(o.grossAmount)}.
                      </SChange>
                    )}
                  </>
                ),
                meta: formatRsd(o.grossAmount),
                illustration: 'calendar',
              };
            })}
          />
          <SNote>
            Isti obroci, porcija, dani, dostava i adresa kao do sada. Cena je po cenovniku koji važi
            danas; tačan iznos (zona, PDV) vidite na sledećem koraku. Sledeći period plaća se po
            ceni važećoj u trenutku obnove.
          </SNote>
          {renew.error && <Alert tone="danger">{apiErrorText(renew.error)}</Alert>}
          <Button
            onClick={() => renew.mutate()}
            loading={renew.isPending}
            disabled={!durationId}
            size="lg"
          >
            Nastavi na plaćanje
          </Button>
        </>
      )}
    </SPage>
  );
};
