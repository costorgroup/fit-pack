'use client';

import { unwrap } from '@fitpack/api-client';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@fitpack/contracts';
import { Alert, Badge, Button, Icon, Input, Select, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import type { Route } from 'next';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { errorMessage, formatRsd } from '@/lib/catalog';
import { formatDateTime } from '@/lib/plans';
import { SMuted, SPager, SRowLink, SStack, SToolbar } from '../catalog-layout';

export const ORDER_TONES = {
  CONFIRMED: 'success',
  PENDING_PAYMENT: 'warning',
  EXPIRED: 'neutral',
  CANCELLED: 'neutral',
} as const;

/** Orders with payment state; money data is read-only in the console (spec §15.2). */
export const OrderList = () => {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  // A new search starts on the first page (adjusted while rendering, as React recommends).
  const [searched, setSearched] = useState(term);
  if (term !== searched) {
    setSearched(term);
    setPage(1);
  }
  const orders = useQuery({
    queryKey: ['admin', 'orders', status, term, page],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/orders', {
          params: {
            query: { status: status || undefined, search: term || undefined, page: String(page) },
          },
        }),
      ),
  });
  const pages = Math.max(1, Math.ceil((orders.data?.total ?? 0) / 25));
  return (
    <SStack>
      <SToolbar role="search" onSubmit={(e) => e.preventDefault()}>
        <Input
          label="Broj ili e-pošta"
          type="search"
          startAdornment={<Icon name="search" />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label="Status"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          options={[
            { value: '', label: 'Svi' },
            ...Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label })),
          ]}
        />
      </SToolbar>
      {orders.isError && <Alert tone="danger">{errorMessage(orders.error)}</Alert>}
      <Table caption="Porudžbine" aria-busy={orders.isFetching}>
        <thead>
          <tr>
            <th scope="col">Broj</th>
            <th scope="col">Kupac</th>
            <th scope="col">Paket</th>
            <th scope="col">Iznos</th>
            <th scope="col">Plaćanje</th>
            <th scope="col">Status</th>
            <th scope="col">Kreirana</th>
          </tr>
        </thead>
        <tbody>
          {(orders.data?.items ?? []).map((o) => (
            <tr key={o.id}>
              <th scope="row">
                <SRowLink href={`/orders/${o.id}` as Route}>{o.number}</SRowLink>
              </th>
              <td>{o.customerEmail}</td>
              <td>{o.packageName}</td>
              <td>{formatRsd(o.totalAmount)}</td>
              <td>
                {PAYMENT_METHOD_LABELS[o.paymentMethod]} ·{' '}
                <SMuted>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</SMuted>
              </td>
              <td>
                <Badge tone={ORDER_TONES[o.status as keyof typeof ORDER_TONES] ?? 'neutral'}>
                  {ORDER_STATUS_LABELS[o.status]}
                </Badge>
              </td>
              <td>{formatDateTime(o.createdAt)}</td>
            </tr>
          ))}
          {orders.data?.items.length === 0 && (
            <tr>
              <td colSpan={7}>
                <SMuted>Nema porudžbina.</SMuted>
              </td>
            </tr>
          )}
        </tbody>
      </Table>
      <SPager>
        <Button variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Prethodna
        </Button>
        <SMuted>
          {page} / {pages}
        </SMuted>
        <Button variant="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>
          Sledeća
        </Button>
      </SPager>
    </SStack>
  );
};
