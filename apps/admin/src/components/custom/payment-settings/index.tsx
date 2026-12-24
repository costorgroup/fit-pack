'use client';

import { type TPaymentMethodConfig, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Input, Switch, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatRsd, toDecimal } from '@/lib/catalog';
import { SGrid, SMuted, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';

const KEY = ['admin', 'payment-methods'] as const;

const MethodForm = ({ config, onDone }: { config: TPaymentMethodConfig; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    isEnabled: config.isEnabled,
    label: config.label,
    description: config.description,
    maxConsumptionDays: config.maxConsumptionDays ? String(config.maxConsumptionDays) : '',
    maxAmount: config.maxAmount ?? '',
    reason: '',
  });
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/settings/payment-methods/{method}', {
          params: { path: { method: config.method as 'CARD' } },
          body: {
            isEnabled: form.isEnabled,
            displayOrder: config.displayOrder,
            label: form.label,
            description: form.description,
            cityIds: config.cityIds,
            maxConsumptionDays: form.maxConsumptionDays ? Number(form.maxConsumptionDays) : null,
            maxAmount: toDecimal(form.maxAmount),
            reason: form.reason,
          },
        }),
      ),
    onSuccess: (rows) => {
      queryClient.setQueryData(KEY, rows);
      onDone();
    },
  });
  return (
    <FormModal
      title={config.label}
      onClose={onDone}
      onSubmit={() => save.mutate()}
      submitting={save.isPending}
      submitDisabled={form.reason.trim().length < 3}
      error={save.error}
    >
      <Switch
        label="Ponudi kupcima"
        checked={form.isEnabled}
        disabled={!config.implemented && !config.isEnabled}
        onChange={(e) => setForm({ ...form, isEnabled: e.target.checked })}
      />
      <SGrid $min={200}>
        <Input
          label="Naziv za kupce"
          value={form.label}
          onChange={(e) => setForm({ ...form, label: e.target.value })}
        />
        <Input
          label="Opis"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <Input
          label="Najviše dana paketa"
          inputMode="numeric"
          value={form.maxConsumptionDays}
          onChange={(e) =>
            setForm({ ...form, maxConsumptionDays: e.target.value.replace(/\D/g, '') })
          }
          hint="Prazno = bez ograničenja"
        />
        <Input
          label="Najveći iznos"
          endAdornment="RSD"
          inputMode="decimal"
          value={form.maxAmount}
          onChange={(e) => setForm({ ...form, maxAmount: e.target.value })}
        />
      </SGrid>
      <Input
        label="Razlog izmene"
        hint="Obavezno; upisuje se u revizioni trag."
        value={form.reason}
        onChange={(e) => setForm({ ...form, reason: e.target.value })}
      />
    </FormModal>
  );
};

/** Payment method switches (spec §13.1); the API enforces them at checkout as well. */
export const PaymentSettings = () => {
  const [editing, setEditing] = useState<TPaymentMethodConfig | null>(null);
  const configs = useQuery({
    queryKey: KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/settings/payment-methods')),
  });
  return (
    <SStack>
      <Alert tone="warning" title="Razvojni pružalac plaćanja">
        Kartica i IPS trenutno rade preko razvojnog adaptera (bez novca). Pravi pružalac se povezuje
        tek posle ugovora sa bankom i probnih pristupnih podataka.
      </Alert>
      {configs.isError && <Alert tone="danger">{errorMessage(configs.error)}</Alert>}
      {editing && <MethodForm config={editing} onDone={() => setEditing(null)} />}
      {configs.data && (
        <Table caption="Načini plaćanja">
          <thead>
            <tr>
              <th scope="col">Način</th>
              <th scope="col">Stanje</th>
              <th scope="col">Najviše dana</th>
              <th scope="col">Najveći iznos</th>
              <th scope="col">Radnje</th>
            </tr>
          </thead>
          <tbody>
            {configs.data.map((c) => (
              <tr key={c.method}>
                <th scope="row">
                  {c.label}
                  <br />
                  <SMuted>pružalac: {c.provider}</SMuted>
                </th>
                <td>
                  <Badge tone={c.isEnabled ? 'success' : 'neutral'}>
                    {c.isEnabled ? 'Uključeno' : 'Isključeno'}
                  </Badge>{' '}
                  {!c.implemented && <Badge tone="warning">Nije podržano</Badge>}
                </td>
                <td>{c.maxConsumptionDays ?? '—'}</td>
                <td>{c.maxAmount ? formatRsd(c.maxAmount) : '—'}</td>
                <td>
                  <Button size="sm" variant="outline" onClick={() => setEditing(c)}>
                    Izmeni
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </SStack>
  );
};
