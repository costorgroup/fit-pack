import styled from '@emotion/native';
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
import { Alert, Badge, Card } from '@fitpack/ui-native';
import { formatRsd } from '@fitpack/utils';
import { useQuery } from '@tanstack/react-query';
import { SLead, STitle } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

const SRow = styled.View(({ theme }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacingNumber[2],
}));
const SDate = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.lg,
  color: theme.colors.text.primary,
}));
const SText = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
}));
const STimeline = styled.View(({ theme }) => ({
  flexDirection: 'row',
  gap: theme.spacingNumber[1],
}));
const SStep = styled.View<{ reached: boolean }>(({ theme, reached }) => ({
  flex: 1,
  height: 6,
  borderRadius: 3,
  backgroundColor: reached ? theme.colors.accent.strong : theme.colors.border.subtle,
}));

/** Deliveries with window, covered days and progress (same API as the web app). */
const DeliveriesScreen = () => {
  const deliveries = useQuery({
    queryKey: ['me', 'deliveries'],
    queryFn: () => unwrap(api.GET('/v1/me/deliveries')),
    // While a box is on the road the estimate changes (ADR 015); refresh every minute.
    refetchInterval: (q) =>
      q.state.data?.some((d) => d.status === 'OUT_FOR_DELIVERY') ? 60_000 : false,
  });
  return (
    <Screen onRefresh={() => void deliveries.refetch()} refreshing={deliveries.isRefetching}>
      <STitle accessibilityRole="header">Dostave</STitle>
      <SLead>Kutija stiže u izabranom dvočasovnom terminu.</SLead>
      {deliveries.isError ? <Alert tone="danger" message={errorMessage(deliveries.error)} /> : null}
      {deliveries.data?.length === 0 ? <SText>Nema dostava u ovom periodu.</SText> : null}
      {deliveries.data?.map((d) => {
        const step = deliveryStep(d.status);
        const live = liveEtaText(d.etaRange, d.stopsBefore);
        return (
          <Card key={`${d.deliveryDate}-${d.windowLabel}-${d.orderNumber}`}>
            <SRow>
              <SDate>
                {formatLocalDate(d.deliveryDate)} · {d.windowLabel}
              </SDate>
              <Badge
                tone={DELIVERY_STATUS_TONES[d.status] ?? 'neutral'}
                label={DELIVERY_STATUS_LABELS[d.status] ?? d.status}
              />
            </SRow>
            <SText>
              Obroci za {d.consumptionDates.map((x) => formatLocalDate(x, false)).join(' i ')}
              {d.deliveredAt ? ` · predato ${formatInstant(d.deliveredAt)}` : ''}
            </SText>
            {step >= 0 ? (
              <STimeline
                accessible
                accessibilityLabel={`Napredak: ${DELIVERY_TIMELINE[step]?.label ?? ''}`}
              >
                {DELIVERY_TIMELINE.map((s, i) => (
                  <SStep key={s.key} reached={i <= step} />
                ))}
              </STimeline>
            ) : null}
            {live ? <Alert tone="info" title={live.title} message={live.detail} /> : null}
            {d.codDue ? (
              <Alert
                tone="info"
                message={`Pripremite ${formatRsd(d.codDue)} za plaćanje pouzećem.`}
              />
            ) : null}
            {d.problem ? (
              <Alert tone="warning" message={`${d.problem} Javićemo vam se oko nove dostave.`} />
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
};

export default DeliveriesScreen;
