'use client';

import { unwrap } from '@fitpack/api-client';
import {
  DELIVERY_STATUS_LABELS,
  DELIVERY_STATUS_TONES,
  DELIVERY_TIMELINE,
  deliveryStep,
  formatInstant,
  formatLocalDate,
  liveEtaText,
} from '@fitpack/contracts';
import { Alert, Badge, Card, Skeleton } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { SDate, SDayHead, SMuted, SPage, STitle } from '../calendar-view/styles';
import { STimeline, SStep } from './styles';

/**
 * Deliveries (spec §14.5): accepted window, covered days and progress from scheduled to
 * delivered. While the box is on the road, an estimated arrival range and the number of
 * deliveries before it (ADR 015); the promise stays the accepted window.
 */
export const CustomerDeliveries = () => {
  const deliveries = useQuery({
    queryKey: ['me', 'deliveries'],
    queryFn: () => unwrap(api.GET('/v1/me/deliveries')),
    // While a box is on the road the estimate changes; refresh every minute.
    refetchInterval: (q) =>
      q.state.data?.some((d) => d.status === 'OUT_FOR_DELIVERY') ? 60_000 : false,
  });
  if (deliveries.isPending) return <Skeleton height={300} />;
  if (deliveries.isError) return <Alert tone="danger">{apiErrorText(deliveries.error)}</Alert>;
  return (
    <SPage>
      <div>
        <STitle>Dostave</STitle>
        <SMuted>Prošla nedelja i naredne dve. Kutija stiže u izabranom dvočasovnom terminu.</SMuted>
      </div>
      {deliveries.data.length === 0 && <SMuted>Nema dostava u ovom periodu.</SMuted>}
      {deliveries.data.map((d) => {
        const step = deliveryStep(d.status);
        const live = liveEtaText(d.etaRange, d.stopsBefore);
        return (
          <Card
            key={`${d.deliveryDate}-${d.windowLabel}-${d.orderNumber}`}
            as="article"
            padding="md"
            aria-label={`Dostava ${formatLocalDate(d.deliveryDate)} ${d.windowLabel}`}
          >
            <SDayHead>
              <SDate>
                {formatLocalDate(d.deliveryDate)} · {d.windowLabel}
              </SDate>
              <Badge tone={DELIVERY_STATUS_TONES[d.status] ?? 'neutral'}>
                {DELIVERY_STATUS_LABELS[d.status] ?? d.status}
              </Badge>
            </SDayHead>
            <SMuted>
              Obroci za {d.consumptionDates.map((x) => formatLocalDate(x, false)).join(' i ')} ·{' '}
              {d.orderNumber}
              {d.deliveredAt && <> · predato {formatInstant(d.deliveredAt)}</>}
            </SMuted>
            {step >= 0 ? (
              <STimeline aria-label="Napredak dostave">
                {DELIVERY_TIMELINE.map((s, i) => (
                  <SStep
                    key={s.key}
                    $reached={i <= step}
                    aria-current={i === step ? 'step' : undefined}
                  >
                    <span>{s.label}</span>
                  </SStep>
                ))}
              </STimeline>
            ) : null}
            {live && (
              <Alert tone="info" title={live.title}>
                {live.detail}
              </Alert>
            )}
            {d.codDue && (
              <Alert tone="info">Pripremite {formatRsd(d.codDue)} za plaćanje pouzećem.</Alert>
            )}
            {d.problem && (
              <Alert tone="warning">
                {d.problem} Javićemo vam se oko nove dostave; za hitna pitanja pišite podršci.
              </Alert>
            )}
          </Card>
        );
      })}
    </SPage>
  );
};
