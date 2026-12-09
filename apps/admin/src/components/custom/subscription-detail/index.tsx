'use client';

import {
  type TAdminSubscriptionDetail,
  type TCalendarDay,
  type TSelection,
  unwrap,
} from '@fitpack/api-client';
import {
  ACTIVE_DAY_STATUSES,
  CHANGE_REQUEST_STATUS_LABELS,
  DAY_STATUS_LABELS,
  DAY_STATUS_TONES,
  DELIVERY_MODE_LABELS,
  formatInstant,
  formatLocalDate,
  SELECTION_STATUS_LABELS,
  type TDeliveryMode,
} from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Select, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { formatDateTime } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { PageHeader } from '../page-header';

const key = (id: string) => ['admin', 'subscription', id] as const;

/** Safe staff choice for one selection: options are evaluated for the customer by the API. */
const StaffSelect = ({
  day,
  selection,
  onSaved,
}: {
  day: TCalendarDay;
  selection: TSelection;
  onSaved: (d: TAdminSubscriptionDetail) => void;
}) => {
  const options = useQuery({
    queryKey: ['admin', 'day-options', day.id],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/consumption-days/{id}/options', { params: { path: { id: day.id } } }),
      ),
  });
  const [optionId, setOptionId] = useState('');
  const [reason, setReason] = useState('');
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/meal-selections/{id}', {
          params: { path: { id: selection.id } },
          body: { menuOptionId: optionId, reason },
        }),
      ),
    onSuccess: onSaved,
  });
  const slot = options.data?.slots.find((s) => s.slotCode === selection.slotCode);
  return (
    <SStack $gap={3}>
      {save.isError && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
      <Select
        label={`Bezbedan obrok — ${selection.slotLabel}`}
        value={optionId}
        placeholder="Izaberite"
        onChange={(e) => setOptionId(e.target.value)}
        options={(slot?.options ?? []).map((o) => ({
          value: o.optionId,
          label: `${o.name}${o.eligibility?.status === 'ELIGIBLE' ? '' : ` — ${o.eligibility?.status ?? ''}`}`,
          disabled:
            !o.eligibility ||
            ['NOT_ELIGIBLE', 'REQUIRES_MANUAL_REVIEW', 'MODE_INCOMPATIBLE'].includes(
              o.eligibility.status,
            ),
        }))}
      />
      <Input label="Razlog" value={reason} onChange={(e) => setReason(e.target.value)} />
      <Button
        onClick={() => save.mutate()}
        loading={save.isPending}
        disabled={!optionId || reason.trim().length < 3}
      >
        Postavi obrok
      </Button>
    </SStack>
  );
};

const DayRow = ({
  day,
  canWrite,
  onSaved,
}: {
  day: TCalendarDay;
  canWrite: boolean;
  onSaved: (d: TAdminSubscriptionDetail) => void;
}) => {
  const [open, setOpen] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const skip = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/consumption-days/{id}/skip', {
          params: { path: { id: day.id } },
          body: { reason },
        }),
      ),
    onSuccess: onSaved,
  });
  const active = ACTIVE_DAY_STATUSES.has(day.status);
  return (
    <Card as="article" padding="md" muted={!active}>
      <SStack $gap={3}>
        <SRow>
          <strong>{formatLocalDate(day.date)}</strong>
          <Badge tone={DAY_STATUS_TONES[day.status] ?? 'neutral'}>
            {DAY_STATUS_LABELS[day.status]}
          </Badge>
          {day.needsAction && <Badge tone="warning">Pažnja</Badge>}
          <SMuted>rok {formatInstant(day.selectionCutoffAt)}</SMuted>
        </SRow>
        {day.selections.map((s) => (
          <SStack key={s.id} $gap={3}>
            <SRow>
              <span>
                {s.slotLabel}: {s.mealName ?? '—'}
              </span>
              <Badge tone={s.status === 'SELECTED' ? 'success' : 'warning'}>
                {SELECTION_STATUS_LABELS[s.status]}
              </Badge>
              <SMuted>{s.source}</SMuted>
              {canWrite && active && s.status !== 'SELECTED' && (
                <Button variant="ghost" onClick={() => setOpen(open === s.id ? null : s.id)}>
                  Reši
                </Button>
              )}
            </SRow>
            {s.reason && <SMuted>{s.reason}</SMuted>}
            {open === s.id && <StaffSelect day={day} selection={s} onSaved={onSaved} />}
          </SStack>
        ))}
        {canWrite && active && (
          <SRow>
            <Input
              label="Razlog pauze"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <Button
              variant="secondary"
              onClick={() => skip.mutate()}
              loading={skip.isPending}
              disabled={reason.trim().length < 3}
            >
              Pauziraj dan
            </Button>
          </SRow>
        )}
        {skip.isError && <Alert tone="danger">{errorMessage(skip.error)}</Alert>}
      </SStack>
    </Card>
  );
};

/** Subscription: entitlement ledger, days with selections, and staff resolution tools. */
export const SubscriptionDetail = ({ id }: { id: string }) => {
  const can = useCan();
  const queryClient = useQueryClient();
  const sub = useQuery({
    queryKey: key(id),
    queryFn: () => unwrap(api.GET('/v1/admin/subscriptions/{id}', { params: { path: { id } } })),
  });
  const onSaved = (d: TAdminSubscriptionDetail) => queryClient.setQueryData(key(id), d);
  if (sub.isPending) return <Skeleton height={400} />;
  if (sub.isError) return <Alert tone="danger">{errorMessage(sub.error)}</Alert>;
  const s = sub.data;
  return (
    <SStack>
      <PageHeader
        title={`${s.customerName ?? s.customerEmail} · ${s.packageName}`}
        description={`${s.customerEmail} · ${s.orderNumber} · ${DELIVERY_MODE_LABELS[s.deliveryMode as TDeliveryMode]} · ${s.daysPerWeek} dana/ned. · ${s.kitchenName}`}
        actions={<Badge tone={s.status === 'ACTIVE' ? 'success' : 'neutral'}>{s.status}</Badge>}
      />
      <SGrid $min={160}>
        {[
          ['Kupljeno dana', s.purchasedDays],
          ['Otvoreno', s.upcomingDays],
          ['Zaključano', s.lockedDays],
          ['Pauzirano', s.skippedDays],
          ['Nezakazano (saldo)', s.balance],
          ['Traži pažnju', s.actionRequired],
        ].map(([label, value]) => (
          <Card key={label} padding="md" muted>
            <SMuted>{label}</SMuted>
            <strong>{value}</strong>
          </Card>
        ))}
      </SGrid>
      {s.changeRequests.length > 0 && (
        <Table caption="Zahtevi za izmenu" showCaption>
          <thead>
            <tr>
              <th scope="col">Vrsta</th>
              <th scope="col">Dan</th>
              <th scope="col">Poruka</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {s.changeRequests.map((r) => (
              <tr key={r.id}>
                <td>{r.category}</td>
                <td>{r.date ? formatLocalDate(r.date) : '—'}</td>
                <td>{r.message}</td>
                <td>{CHANGE_REQUEST_STATUS_LABELS[r.status]}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <section aria-labelledby="days">
        <SSectionHeader>
          <SSectionTitle id="days">Dani obroka</SSectionTitle>
        </SSectionHeader>
        <SGrid $min={340}>
          {s.days.map((d) => (
            <DayRow key={d.id} day={d} canWrite={can('customers.write')} onSaved={onSaved} />
          ))}
        </SGrid>
      </section>
      <Table caption="Knjiga dana (entitlement)" showCaption>
        <thead>
          <tr>
            <th scope="col">Vrsta</th>
            <th scope="col">Količina</th>
            <th scope="col">Dan</th>
            <th scope="col">Razlog</th>
            <th scope="col">Vreme</th>
          </tr>
        </thead>
        <tbody>
          {s.ledger.map((e) => (
            <tr key={e.id}>
              <td>{e.type}</td>
              <td>{e.quantity > 0 ? `+${e.quantity}` : e.quantity}</td>
              <td>{e.date ? formatLocalDate(e.date) : '—'}</td>
              <td>{e.reason ?? '—'}</td>
              <td>{formatDateTime(e.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </SStack>
  );
};
