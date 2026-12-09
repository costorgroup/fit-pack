'use client';

import { unwrap } from '@fitpack/api-client';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@fitpack/contracts';
import { Alert, Badge, ButtonLink, Card, Skeleton, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import type { Route } from 'next';
import { Fragment } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatRsd } from '@/lib/catalog';
import { formatDateTime } from '@/lib/plans';
import { SDefinitionList, SGrid, SMuted, SSectionTitle, SStack } from '../catalog-layout';
import { ORDER_TONES } from '../order-list';
import { RefundPanel } from '../refund-panel';
import { PageHeader } from '../page-header';

/** One order: amounts, payment attempts, money ledger and the append-only timeline. */
export const OrderDetail = ({ id }: { id: string }) => {
  const order = useQuery({
    queryKey: ['admin', 'order', id],
    queryFn: () => unwrap(api.GET('/v1/admin/orders/{id}', { params: { path: { id } } })),
  });
  if (order.isPending) return <Skeleton height={400} />;
  if (order.isError) return <Alert tone="danger">{errorMessage(order.error)}</Alert>;
  const o = order.data;
  const address = o.address as Record<string, string | null> | null;
  return (
    <SStack>
      <PageHeader
        title={`Porudžbina ${o.number}`}
        description={`${o.customerEmail} · ${o.packageName} · ${formatDateTime(o.createdAt)}`}
        actions={
          <Badge tone={ORDER_TONES[o.status as keyof typeof ORDER_TONES] ?? 'neutral'}>
            {ORDER_STATUS_LABELS[o.status]}
          </Badge>
        }
      />
      <SGrid $min={320}>
        <Card as="section" padding="lg" aria-labelledby="amounts">
          <SSectionTitle id="amounts">Iznosi</SSectionTitle>
          <SDefinitionList>
            {o.lines.map((l) => (
              <Fragment key={l.code}>
                <dt>{l.label}</dt>
                <dd>{formatRsd(l.amount)}</dd>
              </Fragment>
            ))}
            <dt>Ukupno (bruto)</dt>
            <dd>{formatRsd(o.totalAmount)}</dd>
            <dt>Neto · PDV {o.vatRatePercent}%</dt>
            <dd>
              {formatRsd(o.netAmount)} · {formatRsd(o.vatAmount)}
            </dd>
            <dt>Plaćanje</dt>
            <dd>
              {PAYMENT_METHOD_LABELS[o.paymentMethod]} · {PAYMENT_STATUS_LABELS[o.paymentStatus]}
            </dd>
          </SDefinitionList>
          {o.subscriptionId && (
            <ButtonLink href={`/subscriptions/${o.subscriptionId}` as Route} variant="secondary">
              Pretplata
            </ButtonLink>
          )}
        </Card>
        <Card as="section" padding="lg" aria-labelledby="address">
          <SSectionTitle id="address">Adresa (snimak)</SSectionTitle>
          <SMuted>
            {address
              ? [
                  address.street,
                  address.houseNumber,
                  address.entrance && `ulaz ${address.entrance}`,
                  address.floor && `sprat ${address.floor}`,
                  address.apartment && `stan ${address.apartment}`,
                ]
                  .filter(Boolean)
                  .join(' ')
              : '—'}
          </SMuted>
          {address?.deliveryNotes && <SMuted>Napomena: {address.deliveryNotes}</SMuted>}
        </Card>
      </SGrid>
      <Table caption="Pokušaji plaćanja" showCaption>
        <thead>
          <tr>
            <th scope="col">Način</th>
            <th scope="col">Status</th>
            <th scope="col">Iznos</th>
            <th scope="col">Kreiran</th>
            <th scope="col">Plaćen</th>
            <th scope="col">Razlog</th>
          </tr>
        </thead>
        <tbody>
          {o.payments.map((p) => (
            <tr key={p.id}>
              <td>{PAYMENT_METHOD_LABELS[p.method]}</td>
              <td>{p.status}</td>
              <td>{formatRsd(p.amount)}</td>
              <td>{formatDateTime(p.createdAt)}</td>
              <td>{formatDateTime(p.paidAt)}</td>
              <td>{p.failureReason ?? '—'}</td>
            </tr>
          ))}
          {o.payments.length === 0 && (
            <tr>
              <td colSpan={6}>
                <SMuted>Bez online plaćanja (gotovina pri dostavi).</SMuted>
              </td>
            </tr>
          )}
        </tbody>
      </Table>
      <Table caption="Novčane promene (knjiga)" showCaption>
        <thead>
          <tr>
            <th scope="col">Vrsta</th>
            <th scope="col">Iznos</th>
            <th scope="col">Napomena</th>
            <th scope="col">Vreme</th>
          </tr>
        </thead>
        <tbody>
          {o.ledger.map((l) => (
            <tr key={`${l.type}-${l.createdAt}`}>
              <td>{l.type}</td>
              <td>{formatRsd(l.amount)}</td>
              <td>{l.note ?? '—'}</td>
              <td>{formatDateTime(l.createdAt)}</td>
            </tr>
          ))}
          {o.ledger.length === 0 && (
            <tr>
              <td colSpan={4}>
                <SMuted>Još nema naplate.</SMuted>
              </td>
            </tr>
          )}
        </tbody>
      </Table>
      <RefundPanel orderId={o.id} paymentMethod={o.paymentMethod} />
      <Table caption="Istorija porudžbine" showCaption>
        <thead>
          <tr>
            <th scope="col">Događaj</th>
            <th scope="col">Vreme</th>
          </tr>
        </thead>
        <tbody>
          {o.events.map((e) => (
            <tr key={`${e.type}-${e.createdAt}`}>
              <td>{e.type}</td>
              <td>{formatDateTime(e.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </SStack>
  );
};
