'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Input, Select, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatRsd, toDecimal } from '@/lib/catalog';
import { formatDateTime } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SNum, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import type { TRefundPanelProps } from './types';

const METHOD_LABELS: Record<string, string> = {
  ORIGINAL_PAYMENT: 'Na karticu / IPS',
  CASH: 'Gotovinom',
  CREDIT: 'Kredit za sledeću kupovinu',
};
const STATUS_TONES = { SUCCEEDED: 'success', PENDING: 'warning', FAILED: 'danger' } as const;

/** Refunds of an order (spec §13.2): reason required, limited to what was received. */
export const RefundPanel = ({ orderId, paymentMethod }: TRefundPanelProps) => {
  const can = useCan();
  const queryClient = useQueryClient();
  const methods = paymentMethod === 'COD' ? ['CASH', 'CREDIT'] : ['ORIGINAL_PAYMENT', 'CREDIT'];
  const [form, setForm] = useState({ amount: '', method: methods[0]!, reason: '' });
  const refunds = useQuery({
    queryKey: ['admin', 'refunds', orderId],
    queryFn: () =>
      unwrap(api.GET('/v1/admin/orders/{id}/refunds', { params: { path: { id: orderId } } })),
  });
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/orders/{id}/refunds', {
          params: { path: { id: orderId } },
          body: {
            amount: toDecimal(form.amount) ?? '',
            method: form.method as 'CREDIT',
            reason: form.reason,
          },
        }),
      ),
    onSuccess: () => {
      setForm({ amount: '', method: methods[0]!, reason: '' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'refunds', orderId] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'order', orderId] });
    },
  });
  return (
    <Card as="section" padding="lg" aria-labelledby="refunds">
      <SStack $gap={4}>
        <SSectionHeader>
          <div>
            <SSectionTitle id="refunds">Povraćaji i kredit</SSectionTitle>
            <p>Najviše do iznosa koji je stvarno primljen. Povraćaj novca dobija fiskalni račun.</p>
          </div>
        </SSectionHeader>
        {refunds.data && refunds.data.length > 0 && (
          <Table caption="Povraćaji">
            <thead>
              <tr>
                <th scope="col">Iznos</th>
                <th scope="col">Način</th>
                <th scope="col">Razlog</th>
                <th scope="col">Stanje</th>
              </tr>
            </thead>
            <tbody>
              {refunds.data.map((r) => (
                <tr key={r.id}>
                  <td>
                    <SNum>{formatRsd(r.amount)}</SNum>
                  </td>
                  <td>
                    {METHOD_LABELS[r.method] ?? r.method}
                    {r.providerReference && (
                      <>
                        <br />
                        <SMuted>{r.providerReference}</SMuted>
                      </>
                    )}
                  </td>
                  <td>{r.reason}</td>
                  <td>
                    <Badge tone={STATUS_TONES[r.status as keyof typeof STATUS_TONES] ?? 'neutral'}>
                      {r.status}
                    </Badge>{' '}
                    <SMuted>{formatDateTime(r.createdAt)}</SMuted>
                    {r.failureReason && <SMuted> · {r.failureReason}</SMuted>}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {create.error && (
          <Alert tone="danger">
            {[errorMessage(create.error), ...errorLines(create.error)].join(' ')}
          </Alert>
        )}
        {can('payment.refund') && (
          <SGrid $min={180}>
            <Input
              label="Iznos (RSD)"
              inputMode="decimal"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
            <Select
              label="Način"
              value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value })}
              options={methods.map((m) => ({ value: m, label: METHOD_LABELS[m]! }))}
            />
            <Input
              label="Razlog"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
            <Button
              variant="danger-soft"
              onClick={() => create.mutate()}
              loading={create.isPending}
              disabled={!form.amount || form.reason.trim().length < 3}
            >
              Vrati
            </Button>
          </SGrid>
        )}
      </SStack>
    </Card>
  );
};
