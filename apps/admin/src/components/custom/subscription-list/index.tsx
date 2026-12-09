'use client';

import { unwrap } from '@fitpack/api-client';
import { DELIVERY_MODE_LABELS, formatLocalDate, type TDeliveryMode } from '@fitpack/contracts';
import { Alert, Badge, Button, Input, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import type { Route } from 'next';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { SMuted, SRowLink, SStack, SToolbar } from '../catalog-layout';

/** Active and past subscriptions with entitlement position and open action items. */
export const SubscriptionList = () => {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const subs = useQuery({
    queryKey: ['admin', 'subscriptions', term],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/subscriptions', { params: { query: { search: term || undefined } } }),
      ),
  });
  return (
    <SStack>
      <SToolbar
        onSubmit={(e) => {
          e.preventDefault();
          setTerm(search.trim());
        }}
      >
        <Input
          label="E-pošta ili broj porudžbine"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button type="submit" variant="secondary">
          Traži
        </Button>
      </SToolbar>
      {subs.isError && <Alert tone="danger">{errorMessage(subs.error)}</Alert>}
      <Table caption="Pretplate" aria-busy={subs.isFetching}>
        <thead>
          <tr>
            <th scope="col">Kupac</th>
            <th scope="col">Paket</th>
            <th scope="col">Dostava</th>
            <th scope="col">Dani</th>
            <th scope="col">Period</th>
            <th scope="col">Pažnja</th>
          </tr>
        </thead>
        <tbody>
          {(subs.data?.items ?? []).map((s) => (
            <tr key={s.id}>
              <th scope="row">
                <SRowLink href={`/subscriptions/${s.id}` as Route}>
                  {s.customerName ?? s.customerEmail}
                </SRowLink>
                <br />
                <SMuted>
                  {s.customerEmail} · {s.orderNumber}
                </SMuted>
              </th>
              <td>{s.packageName}</td>
              <td>{DELIVERY_MODE_LABELS[s.deliveryMode as TDeliveryMode]}</td>
              <td>
                {s.upcomingDays} otvoreno · {s.lockedDays} zaklj. · {s.skippedDays} pauza
              </td>
              <td>
                {formatLocalDate(s.startDate)} – {s.lastDate ? formatLocalDate(s.lastDate) : '…'}
              </td>
              <td>
                {s.actionRequired > 0 ? (
                  <Badge tone="warning">{s.actionRequired} obroka</Badge>
                ) : (
                  '—'
                )}
              </td>
            </tr>
          ))}
          {subs.data?.items.length === 0 && (
            <tr>
              <td colSpan={6}>
                <SMuted>Nema pretplata.</SMuted>
              </td>
            </tr>
          )}
        </tbody>
      </Table>
    </SStack>
  );
};
