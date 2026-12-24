'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Badge, Button, Skeleton, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatRsd } from '@/lib/catalog';
import { KITCHEN_KEYS, PO_STATUS_LABELS, poTone } from '@/lib/kitchen';
import { SMuted, SNum, SRow, SStack } from '../catalog-layout';
import { KitchenPicker } from '../kitchen-picker';
import { PurchaseOrderPanel } from '../purchase-order-panel';

/** Purchase orders of a kitchen; an opened order takes the page until the way back. */
export const PurchaseOrders = () => {
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const orders = useQuery({
    queryKey: KITCHEN_KEYS.orders(kitchenId),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/purchase-orders', {
          params: { path: { id: kitchenId! } },
        }),
      ),
    enabled: !!kitchenId,
  });
  if (orderId)
    return (
      <SStack>
        <SRow>
          <Button size="sm" variant="ghost" onClick={() => setOrderId(null)}>
            ← Sve narudžbenice
          </Button>
        </SRow>
        <PurchaseOrderPanel key={orderId} orderId={orderId} />
      </SStack>
    );
  return (
    <SStack>
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {orders.isPending && kitchenId && <Skeleton height={240} />}
      {orders.error && <Alert tone="danger">{errorMessage(orders.error)}</Alert>}
      {orders.data?.length === 0 && (
        <SMuted>Nema narudžbenica. Nastaju kad se odobri trebovanje.</SMuted>
      )}
      {orders.data && orders.data.length > 0 && (
        <Table caption="Narudžbenice dobavljačima">
          <thead>
            <tr>
              <th scope="col">Broj</th>
              <th scope="col">Dobavljač</th>
              <th scope="col">Iznos</th>
              <th scope="col">Stanje</th>
              <th scope="col">Radnja</th>
            </tr>
          </thead>
          <tbody>
            {orders.data.map((o) => (
              <tr key={o.id}>
                <td>
                  <SNum>{o.number}</SNum>
                  <br />
                  <SMuted>{formatInstant(o.createdAt)}</SMuted>
                </td>
                <td>{o.supplierName}</td>
                <td>
                  <SNum>{formatRsd(o.estimatedTotal)}</SNum>
                </td>
                <td>
                  <Badge tone={poTone(o.status)}>{PO_STATUS_LABELS[o.status] ?? o.status}</Badge>
                </td>
                <td>
                  <Button size="sm" variant="outline" onClick={() => setOrderId(o.id)}>
                    Otvori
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
