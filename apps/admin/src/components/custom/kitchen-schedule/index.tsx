'use client';

import { type TKitchenSchedule, unwrap } from '@fitpack/api-client';
import {
  OFFERED_DELIVERY_MODES,
  formatInstant,
  formatLocalDate,
  type TDeliveryMode,
  type TOfferedDeliveryMode,
} from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Select, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { DELIVERY_MODE_LABELS, fromMinutes, toMinutes } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { KitchenPicker } from '../kitchen-picker';

const OPERATION_LABELS: Record<string, string> = {
  MEAL_SELECTION: 'Izbor obroka',
  SKIP_DAY: 'Pauza dana',
  DELIVERY_WINDOW_CHANGE: 'Promena termina',
  ADDRESS_CHANGE: 'Promena adrese',
};
type TOperation = 'MEAL_SELECTION' | 'SKIP_DAY' | 'DELIVERY_WINDOW_CHANGE' | 'ADDRESS_CHANGE';

/** Cutoff policies and closure days per kitchen (spec §10.2, ADR 010). */
export const KitchenSchedule = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const key = ['admin', 'kitchen-schedule', kitchenId];
  const schedule = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(api.GET('/v1/admin/kitchens/{id}/schedule', { params: { path: { id: kitchenId! } } })),
    enabled: !!kitchenId,
  });
  const onSaved = (d: TKitchenSchedule) => queryClient.setQueryData(key, d);
  const [policy, setPolicy] = useState({
    operation: 'MEAL_SELECTION' as TOperation,
    mode: '',
    leadDays: '2',
    time: '14:00',
  });
  const [closure, setClosure] = useState({ date: '', reason: '' });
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
    onSuccess: onSaved,
  });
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
    },
  });
  const removeClosure = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/admin/kitchen-closures/{id}', { params: { path: { id } } })),
    onSuccess: onSaved,
  });
  const canEdit = can('production.lock');
  const error = addPolicy.error ?? addClosure.error ?? removeClosure.error;

  return (
    <SStack>
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {error && (
        <Alert tone="danger">{[errorMessage(error), ...errorLines(error)].join(' ')}</Alert>
      )}
      {schedule.data && (
        <>
          <Card as="section" padding="lg" aria-labelledby="policies">
            <SSectionHeader>
              <div>
                <SSectionTitle id="policies">Rokovi za izmene</SSectionTitle>
                <p>
                  Rok = N dana pre (prvog) dana obroka u dostavi, u zadato vreme (Beograd), ranije
                  ako je kuhinja tog dana zatvorena. Novo pravilo važi za dane zakazane od sada;
                  postojeći dani zadržavaju svoj rok.
                </p>
              </div>
            </SSectionHeader>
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
                      {p.deliveryMode
                        ? DELIVERY_MODE_LABELS[p.deliveryMode as TDeliveryMode]
                        : 'svi'}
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
                      <SMuted>
                        Nema pravila — koriste se podrazumevana (2 dana ranije u 14:00).
                      </SMuted>
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
            {canEdit && (
              <SGrid $min={180}>
                <Select
                  label="Radnja"
                  value={policy.operation}
                  onChange={(e) =>
                    setPolicy({ ...policy, operation: e.target.value as TOperation })
                  }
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
                <Button
                  onClick={() => addPolicy.mutate()}
                  loading={addPolicy.isPending}
                  disabled={!policy.leadDays}
                >
                  Dodaj pravilo
                </Button>
              </SGrid>
            )}
          </Card>
          <Card as="section" padding="lg" aria-labelledby="closures">
            <SSectionHeader>
              <div>
                <SSectionTitle id="closures">Neradni dani kuhinje</SSectionTitle>
                <p>Tih dana nema obroka ni dostave; dani se pomeraju na kraj paketa.</p>
              </div>
            </SSectionHeader>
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
              </tbody>
            </Table>
            {canEdit && (
              <SRow>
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
                <Button
                  onClick={() => addClosure.mutate()}
                  loading={addClosure.isPending}
                  disabled={!closure.date || closure.reason.trim().length < 2}
                >
                  Dodaj
                </Button>
              </SRow>
            )}
          </Card>
        </>
      )}
    </SStack>
  );
};
