'use client';

import { type TPurchaseOrder, unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatQty, formatRsd, toDecimal } from '@/lib/catalog';
import { KITCHEN_KEYS, localToday, PO_STATUS_LABELS, plusDays, poTone } from '@/lib/kitchen';
import { useCan } from '@/lib/session';
import {
  SGrid,
  SMuted,
  SNum,
  SRow,
  SSectionHeader,
  SSectionTitle,
  SStack,
} from '../catalog-layout';
import type { TPurchaseOrderPanelProps, TReceiptLineForm } from './types';

const receiptForm = (po: TPurchaseOrder): Record<string, TReceiptLineForm> =>
  Object.fromEntries(
    po.lines.map((l) => [
      l.id,
      {
        accepted: String(Math.max(0, l.packs - l.receivedPacks)),
        rejected: '0',
        lotCode: '',
        expiryDate: '',
        price: l.packPrice,
        temperature: '',
      },
    ]),
  );

const ReceiveForm = ({
  po,
  onDone,
}: {
  po: TPurchaseOrder;
  onDone: (po: TPurchaseOrder) => void;
}) => {
  const [form, setForm] = useState(() => receiptForm(po));
  const [documentRef, setDocumentRef] = useState('');
  const set = (id: string, patch: Partial<TReceiptLineForm>) =>
    setForm((f) => ({ ...f, [id]: { ...f[id]!, ...patch } }));
  const open = po.lines.filter((l) => l.receivedPacks < l.packs);
  const receive = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/purchase-orders/{id}/receipts', {
          params: { path: { id: po.id } },
          body: {
            documentRef: documentRef || undefined,
            lines: open
              .map((l) => ({ l, f: form[l.id]! }))
              .filter(({ f }) => Number(f.accepted) + Number(f.rejected) > 0)
              .map(({ l, f }) => ({
                purchaseOrderLineId: l.id,
                acceptedPacks: Number(f.accepted),
                rejectedPacks: Number(f.rejected),
                lotCode: f.lotCode,
                expiryDate: f.expiryDate || undefined,
                actualPackPrice: toDecimal(f.price) ?? l.packPrice,
                temperatureC: toDecimal(f.temperature) ?? undefined,
              })),
          },
        }),
      ),
    onSuccess: onDone,
  });
  return (
    <SStack $gap={4}>
      <SSectionTitle as="h3">Prijem robe</SSectionTitle>
      <SMuted>
        Prepišite šifru lota i rok sa deklaracije. Odbijena pakovanja ostaju otvorena na
        narudžbenici.
      </SMuted>
      {receive.error && (
        <Alert tone="danger">
          {[errorMessage(receive.error), ...errorLines(receive.error)].join(' ')}
        </Alert>
      )}
      <Input
        label="Broj otpremnice / računa"
        value={documentRef}
        onChange={(e) => setDocumentRef(e.target.value)}
      />
      {open.map((l) => {
        const f = form[l.id]!;
        return (
          <Card key={l.id} as="article" padding="md" muted aria-label={l.description}>
            <SStack $gap={3}>
              <p>
                <strong>{l.description}</strong>{' '}
                <SMuted>
                  · otvoreno <SNum>{l.packs - l.receivedPacks}</SNum> pak. · naručeno po{' '}
                  {formatRsd(l.packPrice)}
                </SMuted>
              </p>
              <SGrid $min={150}>
                <Input
                  label="Primljeno (pak.)"
                  inputMode="numeric"
                  value={f.accepted}
                  onChange={(e) => set(l.id, { accepted: e.target.value.replace(/\D/g, '') })}
                />
                <Input
                  label="Odbijeno (pak.)"
                  inputMode="numeric"
                  value={f.rejected}
                  onChange={(e) => set(l.id, { rejected: e.target.value.replace(/\D/g, '') })}
                />
                <Input
                  label="Šifra lota"
                  value={f.lotCode}
                  onChange={(e) => set(l.id, { lotCode: e.target.value })}
                />
                <Input
                  label="Upotrebiti do"
                  type="date"
                  min={localToday()}
                  value={f.expiryDate}
                  onChange={(e) => set(l.id, { expiryDate: e.target.value })}
                />
                <Input
                  label="Cena po pakovanju"
                  inputMode="decimal"
                  value={f.price}
                  onChange={(e) => set(l.id, { price: e.target.value })}
                />
                <Input
                  label="Temperatura (°C)"
                  inputMode="decimal"
                  value={f.temperature}
                  onChange={(e) => set(l.id, { temperature: e.target.value })}
                />
              </SGrid>
            </SStack>
          </Card>
        );
      })}
      <SRow>
        <Button
          onClick={() => receive.mutate()}
          loading={receive.isPending}
          disabled={open.some(
            (l) => Number(form[l.id]!.accepted) > 0 && !form[l.id]!.lotCode.trim(),
          )}
        >
          Potvrdi prijem
        </Button>
      </SRow>
    </SStack>
  );
};

/** One purchase order: lines, send (manual channel), cancel, goods receipt, price variance. */
export const PurchaseOrderPanel = ({ orderId }: TPurchaseOrderPanelProps) => {
  const can = useCan();
  const queryClient = useQueryClient();
  const key = KITCHEN_KEYS.order(orderId);
  const [expected, setExpected] = useState(() => plusDays(localToday(), 1));
  const [cancelReason, setCancelReason] = useState('');
  const order = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(api.GET('/v1/admin/purchase-orders/{id}', { params: { path: { id: orderId } } })),
  });
  const onSaved = (po: TPurchaseOrder) => {
    queryClient.setQueryData(key, po);
    void queryClient.invalidateQueries({ queryKey: ['admin', 'purchase-orders'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'stock'] });
  };
  const send = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/purchase-orders/{id}/send', {
          params: { path: { id: orderId } },
          body: { expectedDeliveryDate: expected || undefined },
        }),
      ),
    onSuccess: onSaved,
  });
  const cancel = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/purchase-orders/{id}/cancel', {
          params: { path: { id: orderId } },
          body: { reason: cancelReason },
        }),
      ),
    onSuccess: onSaved,
  });
  if (order.isPending) return <Skeleton height={200} />;
  if (order.error) return <Alert tone="danger">{errorMessage(order.error)}</Alert>;
  const po = order.data;
  const error = send.error ?? cancel.error;

  return (
    <Card as="section" padding="lg" aria-labelledby="po">
      <SStack $gap={4}>
        <SSectionHeader>
          <div>
            <SSectionTitle id="po">
              {po.number} · {po.supplierName}
            </SSectionTitle>
            <p>
              Procena {formatRsd(po.estimatedTotal)} bez PDV-a · napravljena{' '}
              {formatInstant(po.createdAt)}
              {po.expectedDeliveryDate && (
                <> · očekuje se {formatLocalDate(po.expectedDeliveryDate)}</>
              )}
            </p>
          </div>
          <Badge tone={poTone(po.status)}>{PO_STATUS_LABELS[po.status] ?? po.status}</Badge>
        </SSectionHeader>
        {error && (
          <Alert tone="danger">{[errorMessage(error), ...errorLines(error)].join(' ')}</Alert>
        )}
        <Table caption={`Stavke narudžbenice ${po.number}`}>
          <thead>
            <tr>
              <th scope="col">Stavka</th>
              <th scope="col">Pakovanja</th>
              <th scope="col">Količina</th>
              <th scope="col">Cena/pak.</th>
              <th scope="col">Primljeno</th>
            </tr>
          </thead>
          <tbody>
            {po.lines.map((l) => (
              <tr key={l.id}>
                <td>{l.description}</td>
                <td>
                  <SNum>{l.packs}</SNum>
                </td>
                <td>
                  <SNum>
                    {formatQty(
                      (Number(l.packQuantity) * l.packs).toFixed(4),
                      l.canonicalUnit || null,
                    )}
                  </SNum>
                </td>
                <td>
                  <SNum>{formatRsd(l.packPrice)}</SNum>
                </td>
                <td>
                  <SNum>
                    {l.receivedPacks}/{l.packs}
                  </SNum>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
        {po.receipts.length > 0 && (
          <Table caption="Prijemi">
            <thead>
              <tr>
                <th scope="col">Primljeno</th>
                <th scope="col">Dokument</th>
                <th scope="col">Stavki</th>
                <th scope="col">Razlika u ceni</th>
              </tr>
            </thead>
            <tbody>
              {po.receipts.map((r) => (
                <tr key={r.id}>
                  <td>{formatInstant(r.receivedAt)}</td>
                  <td>{r.documentRef ?? '—'}</td>
                  <td>
                    <SNum>{r.lineCount}</SNum>
                  </td>
                  <td>
                    <Badge tone={Number(r.priceVariance) > 0 ? 'warning' : 'neutral'}>
                      {formatRsd(r.priceVariance)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {po.status === 'DRAFT' && can('procurement.approve') && (
          <SRow>
            <Input
              label="Očekivana isporuka"
              type="date"
              value={expected}
              onChange={(e) => setExpected(e.target.value)}
            />
            <Button onClick={() => send.mutate()} loading={send.isPending}>
              Označi kao poslatu
            </Button>
            <SMuted>
              Dobavljaču je pošaljite uobičajenim putem (e-pošta, telefon); slanje nije
              automatizovano.
            </SMuted>
          </SRow>
        )}
        {(po.status === 'DRAFT' || po.status === 'SENT') &&
          po.receipts.length === 0 &&
          can('procurement.approve') && (
            <SRow>
              <Input
                label="Razlog otkazivanja"
                hideLabel
                placeholder="Razlog otkazivanja"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
              <Button
                variant="danger-soft"
                onClick={() => cancel.mutate()}
                loading={cancel.isPending}
                disabled={cancelReason.trim().length < 3}
              >
                Otkaži
              </Button>
            </SRow>
          )}
        {(po.status === 'SENT' || po.status === 'PARTIALLY_RECEIVED') && can('stock.adjust') && (
          <ReceiveForm key={po.receipts.length} po={po} onDone={onSaved} />
        )}
      </SStack>
    </Card>
  );
};
