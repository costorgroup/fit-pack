'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate, timeUntil } from '@fitpack/contracts';
import { Alert, ButtonLink, Card } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { SActions, SFacts, SMuted, SStack } from '../calendar-view/styles';

/** "Next cutoff" and "next delivery" banner (spec §5.2) with open action items. */
export const OverviewBanner = () => {
  const overview = useQuery({
    queryKey: ['me', 'overview'],
    queryFn: () => unwrap(api.GET('/v1/me/overview')),
  });
  const data = overview.data;
  if (!data) return null;
  return (
    <SStack>
      {data.pendingOrderId && (
        <Alert
          tone="warning"
          title="Porudžbina čeka plaćanje"
          action={
            <ButtonLink href={`/checkout/return?order=${data.pendingOrderId}`}>Nastavi</ButtonLink>
          }
        >
          Plaćanje nije završeno.
        </Alert>
      )}
      {data.renewal && (
        <Alert
          tone="info"
          title={data.renewal.trial ? 'Kako vam se dopao probni dan?' : 'Paket se uskoro završava'}
          action={
            <ButtonLink href={`/renew?subscription=${data.renewal.subscriptionId}`}>
              {data.renewal.trial ? 'Izaberi paket' : 'Obnovi'}
            </ButtonLink>
          }
        >
          {data.renewal.trial
            ? 'Nastavite sa paketom od 7 ili 21 dan.'
            : `Poslednji dan sa obrocima: ${data.renewal.lastDate ? formatLocalDate(data.renewal.lastDate) : 'uskoro'}`}
          {data.renewal.orderBy &&
            ` Obnovite do ${formatInstant(data.renewal.orderBy)} da obroci stižu bez pauze.`}
        </Alert>
      )}
      {data.actionRequired > 0 && (
        <Alert
          tone="warning"
          title="Potreban je vaš izbor"
          action={<ButtonLink href="/calendar">Kalendar</ButtonLink>}
        >
          Za {data.actionRequired} obroka nema bezbednog predloga — izaberite ih pre roka.
        </Alert>
      )}
      {data.subscription && (
        <Card as="section" aria-label="Sledeći rok i dostava">
          <SFacts>
            <div>
              <strong>Sledeći rok za izmene</strong>
              <SMuted>
                {data.nextCutoff
                  ? `${formatInstant(data.nextCutoff.cutoffAt)} (${timeUntil(data.nextCutoff.cutoffAt)}) za ${formatLocalDate(data.nextCutoff.date)}`
                  : 'Nema otvorenih dana.'}
              </SMuted>
            </div>
            <div>
              <strong>Sledeća dostava</strong>
              <SMuted>
                {data.nextDelivery
                  ? `${formatLocalDate(data.nextDelivery.deliveryDate)} · ${data.nextDelivery.windowLabel}`
                  : '—'}
              </SMuted>
            </div>
          </SFacts>
          <SActions>
            <ButtonLink href="/calendar">Izaberi obroke</ButtonLink>
          </SActions>
        </Card>
      )}
    </SStack>
  );
};
