'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Badge, Skeleton, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatQty } from '@/lib/catalog';
import { KITCHEN_KEYS, MOVEMENT_LABELS } from '@/lib/kitchen';
import { SMuted, SNum, SStack } from '../catalog-layout';
import { KitchenPicker } from '../kitchen-picker';

/** Append-only stock ledger, of the whole kitchen or of one lot. */
export const MovementTable = ({
  kitchenId,
  lotId = null,
}: {
  kitchenId: string;
  lotId?: string | null;
}) => {
  const movements = useQuery({
    queryKey: KITCHEN_KEYS.movements(kitchenId, lotId),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/stock-movements', {
          params: { path: { id: kitchenId }, query: lotId ? { lotId: lotId } : {} },
        }),
      ),
  });
  if (movements.isPending) return <Skeleton height={200} />;
  if (movements.error) return <Alert tone="danger">{errorMessage(movements.error)}</Alert>;
  return (
    <Table caption="Kretanja zaliha">
      <thead>
        <tr>
          <th scope="col">Vreme</th>
          <th scope="col">Vrsta</th>
          <th scope="col">Stavka i lot</th>
          <th scope="col">Količina</th>
          <th scope="col">Razlog</th>
        </tr>
      </thead>
      <tbody>
        {movements.data.map((m) => (
          <tr key={m.id}>
            <td>{formatInstant(m.createdAt)}</td>
            <td>
              <Badge tone={Number(m.quantity) > 0 ? 'success' : 'neutral'}>
                {MOVEMENT_LABELS[m.type] ?? m.type}
              </Badge>
            </td>
            <td>
              {m.itemName}
              <br />
              <SMuted>
                {m.lotCode}
                {m.batchCode && <> · serija {m.batchCode}</>}
              </SMuted>
            </td>
            <td>
              <SNum>{formatQty(m.quantity, m.canonicalUnit)}</SNum>
            </td>
            <td>
              <SMuted>{m.reason}</SMuted>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
};

export const StockMovements = () => {
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  return (
    <SStack>
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {kitchenId && <MovementTable kitchenId={kitchenId} />}
    </SStack>
  );
};
