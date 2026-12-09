'use client';

import { type TPaymentMethodConfig, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Input, Switch } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, toDecimal } from '@/lib/catalog';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';

const KEY = ['admin', 'payment-methods'] as const;

const MethodCard = ({ config }: { config: TPaymentMethodConfig }) => {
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
      setForm((f) => ({ ...f, reason: '' }));
    },
  });
  return (
    <Card as="article" padding="lg" aria-label={config.label}>
      <SStack $gap={4}>
        <SRow>
          <strong>{config.label}</strong>
          <Badge tone={config.isEnabled ? 'success' : 'neutral'}>
            {config.isEnabled ? 'Uključeno' : 'Isključeno'}
          </Badge>
          <SMuted>pružalac: {config.provider}</SMuted>
          {!config.implemented && <Badge tone="warning">Nije podržano</Badge>}
        </SRow>
        {save.isError && (
          <Alert tone="danger">
            {[errorMessage(save.error), ...errorLines(save.error)].join(' ')}
          </Alert>
        )}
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
        <SRow>
          <Input
            label="Razlog izmene"
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={form.reason.trim().length < 3}
          >
            Sačuvaj
          </Button>
        </SRow>
      </SStack>
    </Card>
  );
};

/** Payment method switches (spec §13.1); the API enforces them at checkout as well. */
export const PaymentSettings = () => {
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
      {configs.data?.map((c) => (
        <MethodCard key={`${c.method}-${c.isEnabled}`} config={c} />
      ))}
    </SStack>
  );
};
