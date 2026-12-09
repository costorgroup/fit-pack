import styled from '@emotion/native';
import { type TCalendarDay, unwrap } from '@fitpack/api-client';
import {
  ACTIVE_DAY_STATUSES,
  DAY_STATUS_LABELS,
  DAY_STATUS_TONES,
  DELIVERY_STATUS_LABELS,
  DELIVERY_STATUS_TONES,
  formatInstant,
  formatLocalDate,
  SELECTION_STATUS_LABELS,
  timeUntil,
} from '@fitpack/contracts';
import { Alert, Badge, Button, Card } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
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

const KEY = ['me', 'calendar'] as const;

const DayCard = ({ day }: { day: TCalendarDay }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: (action: 'skip' | 'unskip') =>
      unwrap(
        action === 'skip'
          ? api.POST('/v1/me/consumption-days/{id}/skip', { params: { path: { id: day.id } } })
          : api.POST('/v1/me/consumption-days/{id}/unskip', { params: { path: { id: day.id } } }),
      ),
    onSuccess: (data) => queryClient.setQueryData(KEY, data),
  });
  const active = ACTIVE_DAY_STATUSES.has(day.status);
  const delivery = day.deliveries[0];
  return (
    <Card muted={!active}>
      <SRow>
        <SDate>{formatLocalDate(day.date)}</SDate>
        <Badge
          tone={DAY_STATUS_TONES[day.status] ?? 'neutral'}
          label={DAY_STATUS_LABELS[day.status] ?? day.status}
        />
      </SRow>
      {day.needsAction ? <Badge tone="warning" label="Potreban izbor" /> : null}
      {day.canEdit ? (
        <SText>
          Izmene do {formatInstant(day.selectionCutoffAt)} ({timeUntil(day.selectionCutoffAt)})
        </SText>
      ) : null}
      {delivery && active ? (
        <SRow>
          <SText>
            Dostava {formatLocalDate(delivery.deliveryDate)} · {delivery.windowLabel}
          </SText>
          {delivery.status ? (
            <Badge
              tone={DELIVERY_STATUS_TONES[delivery.status] ?? 'neutral'}
              label={DELIVERY_STATUS_LABELS[delivery.status] ?? delivery.status}
            />
          ) : null}
        </SRow>
      ) : null}
      {active
        ? day.selections.map((s) => (
            <SText key={s.id}>
              {s.slotLabel}: {s.mealName ?? '—'}
              {s.status !== 'SELECTED' ? ` · ${SELECTION_STATUS_LABELS[s.status]}` : ''}
            </SText>
          ))
        : null}
      {toggle.isError ? <Alert tone="danger" message={errorMessage(toggle.error)} /> : null}
      <SRow>
        {day.canEdit ? (
          <Button
            label="Izaberi obroke"
            size="sm"
            onPress={() => router.push({ pathname: '/day/[id]', params: { id: day.id } })}
          />
        ) : null}
        {day.canSkip ? (
          <Button
            label="Pauziraj"
            size="sm"
            variant="ghost"
            onPress={() => toggle.mutate('skip')}
            loading={toggle.isPending}
          />
        ) : null}
        {day.canUnskip ? (
          <Button
            label="Vrati dan"
            size="sm"
            variant="secondary"
            onPress={() => toggle.mutate('unskip')}
            loading={toggle.isPending}
          />
        ) : null}
      </SRow>
    </Card>
  );
};

/** Consumption days with cutoffs, deliveries and selections (same API as the web app). */
const CalendarScreen = () => {
  const router = useRouter();
  const calendar = useQuery({ queryKey: KEY, queryFn: () => unwrap(api.GET('/v1/me/calendar')) });
  const sub = calendar.data?.subscriptions.find((s) => s.status === 'ACTIVE');
  return (
    <Screen onRefresh={() => void calendar.refetch()} refreshing={calendar.isRefetching}>
      <STitle accessibilityRole="header">Kalendar</STitle>
      {calendar.isError ? <Alert tone="danger" message={errorMessage(calendar.error)} /> : null}
      {calendar.data && !sub ? (
        <Alert
          tone="info"
          message="Još nemate aktivan paket."
          action={
            <Button
              label="Napravi plan"
              variant="secondary"
              onPress={() => router.push('/onboarding')}
            />
          }
        />
      ) : null}
      {sub ? (
        <SLead>
          {sub.packageName} · {sub.orderNumber}. Pred vama {sub.upcomingDays} dana; pauziran dan se
          dodaje na kraj.
        </SLead>
      ) : null}
      {calendar.data?.days.map((day) => (
        <DayCard key={day.id} day={day} />
      ))}
    </Screen>
  );
};

export default CalendarScreen;
