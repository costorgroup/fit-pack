'use client';

import { type TKitchenSchedule, unwrap } from '@fitpack/api-client';
import {
  OFFERED_DELIVERY_MODES,
  formatInstant,
  formatLocalDate,
  type TDeliveryMode,
  type TOfferedDeliveryMode,
} from '@fitpack/contracts';
import { Alert, Badge, Button, Input, Select, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { DELIVERY_MODE_LABELS, fromMinutes, toMinutes } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { KitchenPicker } from '../kitchen-picker';
import { PageAction } from '../page-action';

const OPERATION_LABELS: Record<string, string> = {
  MEAL_SELECTION: 'Izbor obroka',
  SKIP_DAY: 'Pauza dana',
  DELIVERY_WINDOW_CHANGE: 'Promena termina',
  ADDRESS_CHANGE: 'Promena adrese',
};
type TOperation = 'MEAL_SELECTION' | 'SKIP_DAY' | 'DELIVERY_WINDOW_CHANGE' | 'ADDRESS_CHANGE';

/** Schedule of the chosen kitchen, shared by both pages. */
const useSchedule = () => {
  const queryClient = useQueryClient();
  const canEdit = useCan()('production.lock');
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const key = ['admin', 'kitchen-schedule', kitchenId];
  const schedule = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(api.GET('/v1/admin/kitchens/{id}/schedule', { params: { path: { id: kitchenId! } } })),
    enabled: !!kitchenId,
  });
  const onSaved = (d: TKitchenSchedule) => queryClient.setQueryData(key, d);
  return { canEdit, kitchenId, setKitchenId, isAdding, setIsAdding, schedule, onSaved };
};

/** Cutoff policies per kitchen (spec §10.2, ADR 010). */
export const CutoffPolicies = () => {
  const { canEdit, kitchenId, setKitchenId, isAdding, setIsAdding, schedule, onSaved } =
    useSchedule();
  const [policy, setPolicy] = useState({
    operation: 'MEAL_SELECTION' as TOperation,
    mode: '',
    leadDays: '2',
    time: '14:00',
  });
  const addPolicy = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/kitchens/{id}/cutoff-policies', {
          params: { path: { id: kitchenId! } },
          body: {
            operation: policy.operation,
            deliveryMode: (policy.mode || null) as TOfferedDeliveryMode | null,
            leadDays: Number(policy.leadDays),
            localMinute: toMinutes(policy.time),
          },
        }),
      ),
    onSuccess: (d) => {
      onSaved(d);
      setIsAdding(false);
    },
  });
  return (
    <SStack>
      {canEdit && kitchenId && (
        <PageAction>
          <Button onClick={() => setIsAdding(true)}>Novo pravilo</Button>
        </PageAction>
      )}
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {schedule.error && <Alert tone="danger">{errorMessage(schedule.error)}</Alert>}
      {isAdding && (
        <FormModal
          title="Novo pravilo"
          description="Važi za dane zakazane od sada; postojeći dani zadržavaju svoj rok."
          onClose={() => setIsAdding(false)}
          onSubmit={() => addPolicy.mutate()}
          submitting={addPolicy.isPending}
          submitDisabled={!policy.leadDays}
          error={addPolicy.error}
        >
          <SGrid $min={180}>
            <Select
              label="Radnja"
              value={policy.operation}
              onChange={(e) => setPolicy({ ...policy, operation: e.target.value as TOperation })}
              options={Object.entries(OPERATION_LABELS).map(([value, label]) => ({
                value,
                label,
              }))}
            />
            <Select
              label="Način dostave"
              value={policy.mode}
              onChange={(e) => setPolicy({ ...policy, mode: e.target.value })}
              options={[
                { value: '', label: 'Svi' },
                ...OFFERED_DELIVERY_MODES.map((m) => ({
                  value: m,
                  label: DELIVERY_MODE_LABELS[m],
                })),
              ]}
            />
            <Input
              label="Dana ranije"
              inputMode="numeric"
              value={policy.leadDays}
              onChange={(e) =>
                setPolicy({ ...policy, leadDays: e.target.value.replace(/\D/g, '') })
              }
            />
            <Input
              label="Vreme"
              type="time"
              value={policy.time}
              onChange={(e) => setPolicy({ ...policy, time: e.target.value })}
            />
          </SGrid>
        </FormModal>
      )}
      {schedule.data && (
        <Table caption="Pravila rokova">
          <thead>
            <tr>
              <th scope="col">Radnja</th>
              <th scope="col">Način dostave</th>
              <th scope="col">Rok</th>
              <th scope="col">Važi od</th>
            </tr>
          </thead>
          <tbody>
            {schedule.data.policies.map((p) => (
              <tr key={p.id}>
                <td>
                  {OPERATION_LABELS[p.operation]}{' '}
                  {p.isCurrent && <Badge tone="accent">Važeće</Badge>}
                </td>
                <td>
                  {p.deliveryMode ? DELIVERY_MODE_LABELS[p.deliveryMode as TDeliveryMode] : 'svi'}
                </td>
                <td>
                  {p.leadDays} dana ranije u {fromMinutes(p.localMinute)}
                </td>
                <td>{formatInstant(p.effectiveFrom)}</td>
              </tr>
            ))}
            {schedule.data.policies.length === 0 && (
              <tr>
                <td colSpan={4}>
                  <SMuted>Nema pravila — koriste se podrazumevana (2 dana ranije u 14:00).</SMuted>
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      )}
    </SStack>
  );
};

/** Closure days per kitchen (spec §10.2). */
export const KitchenClosures = () => {
  const { canEdit, kitchenId, setKitchenId, isAdding, setIsAdding, schedule, onSaved } =
    useSchedule();
  const [closure, setClosure] = useState({ date: '', reason: '' });
  const addClosure = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/kitchens/{id}/closures', {
          params: { path: { id: kitchenId! } },
          body: closure,
        }),
      ),
    onSuccess: (d) => {
      onSaved(d);
      setClosure({ date: '', reason: '' });
      setIsAdding(false);
    },
  });
  const removeClosure = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/admin/kitchen-closures/{id}', { params: { path: { id } } })),
    onSuccess: onSaved,
  });
  return (
    <SStack>
      {canEdit && kitchenId && (
        <PageAction>
          <Button onClick={() => setIsAdding(true)}>Novi neradni dan</Button>
        </PageAction>
      )}
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {schedule.error && <Alert tone="danger">{errorMessage(schedule.error)}</Alert>}
      {removeClosure.error && <Alert tone="danger">{errorMessage(removeClosure.error)}</Alert>}
      {isAdding && (
        <FormModal
          title="Novi neradni dan"
          onClose={() => setIsAdding(false)}
          onSubmit={() => addClosure.mutate()}
          submitting={addClosure.isPending}
          submitDisabled={!closure.date || closure.reason.trim().length < 2}
          error={addClosure.error}
        >
          <SGrid $min={180}>
            <Input
              label="Datum"
              type="date"
              value={closure.date}
              onChange={(e) => setClosure({ ...closure, date: e.target.value })}
            />
            <Input
              label="Razlog"
              value={closure.reason}
              onChange={(e) => setClosure({ ...closure, reason: e.target.value })}
            />
          </SGrid>
        </FormModal>
      )}
      {schedule.data && (
        <Table caption="Neradni dani">
          <thead>
            <tr>
              <th scope="col">Datum</th>
              <th scope="col">Razlog</th>
              {canEdit && <th scope="col">Radnje</th>}
            </tr>
          </thead>
          <tbody>
            {schedule.data.closures.map((c) => (
              <tr key={c.id}>
                <td>
                  {formatLocalDate(c.date)} {c.date.slice(0, 4)}
                </td>
                <td>{c.reason}</td>
                {canEdit && (
                  <td>
                    <Button
                      variant="ghost"
                      onClick={() => removeClosure.mutate(c.id)}
                      loading={removeClosure.isPending && removeClosure.variables === c.id}
                    >
                      Ukloni
                    </Button>
                  </td>
                )}
              </tr>
            ))}
            {schedule.data.closures.length === 0 && (
              <tr>
                <td colSpan={3}>
                  <SMuted>Nema neradnih dana.</SMuted>
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      )}
    </SStack>
  );
};
