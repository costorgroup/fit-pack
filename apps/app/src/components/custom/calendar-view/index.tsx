'use client';

import { type TCalendarDay, unwrap } from '@fitpack/api-client';
import {
  ACTIVE_DAY_STATUSES,
  DAY_STATUS_LABELS,
  DAY_STATUS_TONES,
  DELIVERY_STATUS_LABELS,
  DELIVERY_STATUS_TONES,
  DELIVERY_MODE_LABELS,
  formatInstant,
  formatLocalDate,
  SELECTION_STATUS_LABELS,
  type TDeliveryMode,
  timeUntil,
} from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  Select,
  Skeleton,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { DayEditor } from '../day-editor';
import {
  SActions,
  SDate,
  SDayHead,
  SDays,
  SFacts,
  SMuted,
  SPage,
  SSelections,
  SStack,
  STitle,
} from './styles';

const CALENDAR_KEY = ['me', 'calendar'] as const;

const ChangeRequestForm = ({ day, onDone }: { day: TCalendarDay; onDone: () => void }) => {
  const [category, setCategory] = useState<
    'SKIP_DAY' | 'MEAL_SELECTION' | 'DELIVERY_WINDOW' | 'OTHER'
  >('SKIP_DAY');
  const [message, setMessage] = useState('');
  const send = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/change-requests', {
          body: { category, consumptionDayId: day.id, message },
        }),
      ),
    onSuccess: onDone,
  });
  return (
    <SStack>
      <Alert tone="info">Rok je prošao: izmenu može da odobri naš tim, bez garancije.</Alert>
      {send.isError && <Alert tone="danger">{apiErrorText(send.error)}</Alert>}
      <Select
        label="Šta želite da promenite?"
        value={category}
        onChange={(e) => setCategory(e.target.value as typeof category)}
        options={[
          { value: 'SKIP_DAY', label: 'Pauza ovog dana' },
          { value: 'MEAL_SELECTION', label: 'Drugi obrok' },
          { value: 'DELIVERY_WINDOW', label: 'Termin dostave' },
          { value: 'OTHER', label: 'Nešto drugo' },
        ]}
      />
      <Textarea
        label="Poruka"
        maxLength={1000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      <SActions>
        <Button
          onClick={() => send.mutate()}
          loading={send.isPending}
          disabled={message.trim().length < 3}
        >
          Pošalji zahtev
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Otkaži
        </Button>
      </SActions>
    </SStack>
  );
};

const DayCard = ({ day }: { day: TCalendarDay }) => {
  const queryClient = useQueryClient();
  const [panel, setPanel] = useState<'edit' | 'request' | null>(null);
  const [sent, setSent] = useState(false);
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: CALENDAR_KEY });
    void queryClient.invalidateQueries({ queryKey: ['me', 'overview'] });
  };
  const toggle = useMutation({
    mutationFn: (action: 'skip' | 'unskip') =>
      unwrap(
        action === 'skip'
          ? api.POST('/v1/me/consumption-days/{id}/skip', { params: { path: { id: day.id } } })
          : api.POST('/v1/me/consumption-days/{id}/unskip', { params: { path: { id: day.id } } }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(CALENDAR_KEY, data);
      void queryClient.invalidateQueries({ queryKey: ['me', 'overview'] });
    },
  });
  const delivery = day.deliveries[0];
  const active = ACTIVE_DAY_STATUSES.has(day.status);
  return (
    <Card as="li" padding="md" muted={!active} aria-label={formatLocalDate(day.date)}>
      <SStack>
        <SDayHead>
          <SDate>{formatLocalDate(day.date)}</SDate>
          <SFacts>
            {day.needsAction && <Badge tone="warning">Potreban izbor</Badge>}
            <Badge tone={DAY_STATUS_TONES[day.status] ?? 'neutral'}>
              {DAY_STATUS_LABELS[day.status]}
            </Badge>
          </SFacts>
        </SDayHead>
        {day.canEdit && (
          <SMuted>
            Izmene do {formatInstant(day.selectionCutoffAt)} ({timeUntil(day.selectionCutoffAt)})
          </SMuted>
        )}
        {delivery && active && (
          <SMuted>
            Dostava {formatLocalDate(delivery.deliveryDate)} · {delivery.windowLabel}
            {delivery.consumptionDates.length > 1
              ? ` · obroci za ${delivery.consumptionDates.map((d) => formatLocalDate(d, false)).join(' i ')}`
              : ''}
            {delivery.status && (
              <>
                {' '}
                <Badge tone={DELIVERY_STATUS_TONES[delivery.status] ?? 'neutral'}>
                  {DELIVERY_STATUS_LABELS[delivery.status] ?? delivery.status}
                </Badge>
              </>
            )}
          </SMuted>
        )}
        {active && (
          <SSelections>
            {day.selections.map((s) => (
              <li key={s.id}>
                <span>
                  <strong>{s.slotLabel}:</strong> {s.mealName ?? '—'}
                  {s.quantity > 1 ? ` ×${s.quantity}` : ''}
                </span>
                {s.status !== 'SELECTED' ? (
                  <Badge
                    tone={s.status === 'PENDING_MENU' ? 'neutral' : 'warning'}
                    title={s.reason ?? undefined}
                  >
                    {SELECTION_STATUS_LABELS[s.status]}
                  </Badge>
                ) : s.source === 'DEFAULT' ? (
                  <Badge tone="neutral">Predlog</Badge>
                ) : null}
              </li>
            ))}
          </SSelections>
        )}
        {toggle.isError && <Alert tone="danger">{apiErrorText(toggle.error)}</Alert>}
        {sent && <Alert tone="success">Zahtev je poslat. Javićemo vam odluku.</Alert>}
        <SActions>
          {day.canEdit && (
            <Button
              variant={panel === 'edit' ? 'secondary' : 'primary'}
              onClick={() => setPanel(panel === 'edit' ? null : 'edit')}
            >
              {panel === 'edit' ? 'Zatvori' : 'Izaberi obroke'}
            </Button>
          )}
          {day.canSkip && (
            <Button
              variant="ghost"
              onClick={() => toggle.mutate('skip')}
              loading={toggle.isPending}
            >
              Pauziraj dan
            </Button>
          )}
          {day.canUnskip && (
            <Button
              variant="secondary"
              onClick={() => toggle.mutate('unskip')}
              loading={toggle.isPending}
            >
              Vrati dan
            </Button>
          )}
          {active && !day.canEdit && !sent && panel !== 'request' && (
            <Button variant="ghost" onClick={() => setPanel('request')}>
              Zahtev za izmenu
            </Button>
          )}
        </SActions>
        {panel === 'edit' && <DayEditor dayId={day.id} onChanged={refresh} />}
        {panel === 'request' && (
          <ChangeRequestForm
            day={day}
            onDone={() => {
              setPanel(null);
              setSent(true);
            }}
          />
        )}
      </SStack>
    </Card>
  );
};

/** Calendar of consumption days (spec §14.4): editable, locked, paused, with deliveries. */
export const CalendarView = () => {
  const calendar = useQuery({
    queryKey: CALENDAR_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/calendar')),
  });
  if (calendar.isPending) return <Skeleton height={400} />;
  if (calendar.isError) return <Alert tone="danger">{apiErrorText(calendar.error)}</Alert>;
  const { subscriptions, days } = calendar.data;
  const sub = subscriptions.find((s) => s.status === 'ACTIVE') ?? subscriptions[0];
  if (!sub) {
    return (
      <SPage>
        <STitle>Kalendar</STitle>
        <Alert tone="info" action={<ButtonLink href="/onboarding">Napravi plan</ButtonLink>}>
          Još nemate aktivan paket.
        </Alert>
      </SPage>
    );
  }
  return (
    <SPage>
      <div>
        <STitle>Kalendar</STitle>
        <SMuted>
          {sub.packageName} · {DELIVERY_MODE_LABELS[sub.deliveryMode as TDeliveryMode]} · porudžbina{' '}
          {sub.orderNumber}. Pred vama {sub.upcomingDays} dana, zaključano {sub.lockedDays},
          pauzirano {sub.skippedDays}. Pauziran dan se dodaje na kraj paketa.
        </SMuted>
      </div>
      <SDays>
        {days.map((day) => (
          <DayCard key={day.id} day={day} />
        ))}
      </SDays>
    </SPage>
  );
};
