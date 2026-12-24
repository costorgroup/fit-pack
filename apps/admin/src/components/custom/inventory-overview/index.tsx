'use client';

import { type TStockItem, type TStockLot, unwrap } from '@fitpack/api-client';
import { formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, Button, Input, Modal, Select, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { api } from '@/lib/api';
import {
  CATALOG_KEYS,
  errorMessage,
  formatQty,
  formatUnitCost,
  toDecimal,
  UNIT_LABELS,
} from '@/lib/catalog';
import { formatExpiry, KITCHEN_KEYS, localToday, LOT_STATUS_LABELS } from '@/lib/kitchen';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SNum, SRow, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { KitchenPicker } from '../kitchen-picker';
import { PageAction } from '../page-action';
import { EMPTY_ADJUSTMENT, EMPTY_RECEIPT, expiryTone } from './data';
import { MovementTable } from './movements';

const nearestExpiry = (item: TStockItem) =>
  item.lots
    .map((l) => l.expiryDate)
    .filter((d): d is string => !!d)
    .sort()[0] ?? null;

/** Stock by item and lot, waste/corrections, and receipts without an order. */
export const InventoryOverview = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const today = localToday();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [lot, setLot] = useState<{ item: TStockItem; lot: TStockLot } | null>(null);
  const [historyLot, setHistoryLot] = useState<string | null>(null);
  const [adjustment, setAdjustment] = useState(EMPTY_ADJUSTMENT);
  const [isReceiving, setIsReceiving] = useState(false);
  const [receipt, setReceipt] = useState(EMPTY_RECEIPT);

  const stock = useQuery({
    queryKey: KITCHEN_KEYS.stock(kitchenId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/kitchens/{id}/stock', { params: { path: { id: kitchenId! } } })),
    enabled: !!kitchenId,
  });
  const locations = useQuery({
    queryKey: KITCHEN_KEYS.locations(kitchenId),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/storage-locations', {
          params: { path: { id: kitchenId! } },
        }),
      ),
    enabled: !!kitchenId,
  });
  const canAdjust = can('stock.adjust');
  const ingredients = useQuery({
    queryKey: [...CATALOG_KEYS.ingredients, 'all-for-stock'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/ingredients', {
          params: { query: { page: 1, pageSize: 100, active: 'true' } },
        }),
      ),
    enabled: canAdjust,
  });
  const packaging = useQuery({
    queryKey: CATALOG_KEYS.packaging,
    queryFn: () => unwrap(api.GET('/v1/admin/packaging')),
    enabled: canAdjust,
  });

  const refresh = (data: TStockItem[]) => {
    queryClient.setQueryData(KITCHEN_KEYS.stock(kitchenId), data);
    void queryClient.invalidateQueries({ queryKey: ['admin', 'stock-movements', kitchenId] });
  };
  const adjust = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/stock-adjustments', {
          body: {
            lotId: lot!.lot.id,
            type: adjustment.type,
            quantity: toDecimal(adjustment.quantity) ?? '',
            reason: adjustment.reason,
          },
        }),
      ),
    onSuccess: (data) => {
      refresh(data);
      setLot(null);
      setAdjustment(EMPTY_ADJUSTMENT);
    },
  });
  const receive = useMutation({
    mutationFn: () => {
      const [kind, id] = receipt.item.split(':');
      return unwrap(
        api.POST('/v1/admin/kitchens/{id}/stock-lots', {
          params: { path: { id: kitchenId! } },
          body: {
            ...(kind === 'i' ? { ingredientId: id } : { packagingSkuId: id }),
            quantity: toDecimal(receipt.quantity) ?? '',
            unit: receipt.unit as 'G',
            totalNetCost: toDecimal(receipt.totalNetCost) ?? '',
            lotCode: receipt.lotCode,
            expiryDate: receipt.expiryDate || undefined,
            storageLocationId: receipt.storageLocationId || undefined,
            reason: receipt.reason,
          },
        }),
      );
    },
    onSuccess: (data) => {
      refresh(data);
      setReceipt(EMPTY_RECEIPT);
      setIsReceiving(false);
    },
  });
  const itemOptions = [
    ...(ingredients.data?.items ?? []).map((i) => ({ value: `i:${i.id}`, label: i.name })),
    ...(packaging.data ?? []).map((p) => ({ value: `p:${p.id}`, label: `${p.name} (ambalaža)` })),
  ];

  return (
    <SStack>
      {canAdjust && kitchenId && (
        <PageAction>
          <Button onClick={() => setIsReceiving(true)}>Prijem robe</Button>
        </PageAction>
      )}
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {stock.isError && <Alert tone="danger">{errorMessage(stock.error)}</Alert>}
      {stock.isPending && kitchenId && <Skeleton height={240} />}
      {stock.data && (
        <Table caption="Zalihe po stavci">
          <thead>
            <tr>
              <th scope="col">Stavka</th>
              <th scope="col">Na stanju</th>
              <th scope="col">Rezervisano</th>
              <th scope="col">Slobodno</th>
              <th scope="col">Najbliži rok</th>
              <th scope="col">Lotovi</th>
            </tr>
          </thead>
          <tbody>
            {stock.data.map((item) => {
              const key = item.ingredientId ?? item.packagingSkuId ?? item.name;
              const expiry = nearestExpiry(item);
              return (
                <Fragment key={key}>
                  <tr>
                    <td>{item.name}</td>
                    <td>
                      <SNum>{formatQty(item.onHand, item.canonicalUnit)}</SNum>
                    </td>
                    <td>
                      <SNum>{formatQty(item.reserved, item.canonicalUnit)}</SNum>
                    </td>
                    <td>
                      <SNum>{formatQty(item.available, item.canonicalUnit)}</SNum>
                    </td>
                    <td>
                      {expiry ? (
                        <Badge tone={expiryTone(expiry, today)}>
                          {formatExpiry(expiry, formatLocalDate)}
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <Button
                        size="sm"
                        variant={open === key ? 'secondary' : 'ghost'}
                        aria-expanded={open === key}
                        onClick={() => setOpen(open === key ? null : key)}
                      >
                        {item.lots.length} {open === key ? '▲' : '▼'}
                      </Button>
                    </td>
                  </tr>
                  {open === key &&
                    item.lots.map((l) => (
                      <tr key={l.id}>
                        <td>
                          <SMuted>
                            Lot <SNum>{l.lotCode}</SNum>
                            <br />
                            {l.supplierName ?? 'bez dobavljača'} · {l.location ?? 'bez lokacije'}
                          </SMuted>
                        </td>
                        <td>
                          <SNum>{formatQty(l.onHand, item.canonicalUnit)}</SNum>
                        </td>
                        <td>
                          <SNum>{formatQty(l.reserved, item.canonicalUnit)}</SNum>
                        </td>
                        <td>
                          <SMuted>{formatUnitCost(l.unitCost, item.canonicalUnit)}</SMuted>
                        </td>
                        <td>
                          {l.expiryDate ? (
                            <Badge tone={expiryTone(l.expiryDate, today)}>
                              {formatExpiry(l.expiryDate, formatLocalDate)}
                            </Badge>
                          ) : (
                            '—'
                          )}{' '}
                          {l.status !== 'AVAILABLE' && (
                            <Badge tone="danger">{LOT_STATUS_LABELS[l.status]}</Badge>
                          )}
                        </td>
                        <td>
                          <SRow>
                            <Button size="sm" variant="ghost" onClick={() => setHistoryLot(l.id)}>
                              Istorija
                            </Button>
                            {canAdjust && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setLot({ item, lot: l })}
                              >
                                Otpis / korekcija
                              </Button>
                            )}
                          </SRow>
                        </td>
                      </tr>
                    ))}
                </Fragment>
              );
            })}
            {stock.data.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <SMuted>
                    Nema zaliha. Primite robu po narudžbenici ili upišite početno stanje.
                  </SMuted>
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      )}
      {lot && (
        <FormModal
          title={`${lot.item.name} · lot ${lot.lot.lotCode}`}
          description={`Na stanju ${formatQty(lot.lot.onHand, lot.item.canonicalUnit)}, rezervisano ${formatQty(lot.lot.reserved, lot.item.canonicalUnit)}. Količina u ${UNIT_LABELS[lot.item.canonicalUnit as 'G'] ?? lot.item.canonicalUnit}; korekcija može biti negativna.`}
          onClose={() => {
            setLot(null);
            adjust.reset();
          }}
          onSubmit={() => adjust.mutate()}
          submitting={adjust.isPending}
          submitDisabled={!adjustment.quantity || adjustment.reason.trim().length < 3}
          error={adjust.error}
        >
          <SGrid $min={180}>
            <Select
              label="Vrsta"
              value={adjustment.type}
              onChange={(e) =>
                setAdjustment({ ...adjustment, type: e.target.value as 'WASTE' | 'ADJUST' })
              }
              options={[
                { value: 'WASTE', label: 'Otpis (kvar, rok, oštećenje)' },
                { value: 'ADJUST', label: 'Korekcija posle popisa' },
              ]}
            />
            <Input
              label="Količina"
              inputMode="decimal"
              value={adjustment.quantity}
              onChange={(e) => setAdjustment({ ...adjustment, quantity: e.target.value })}
            />
            <Input
              label="Razlog"
              value={adjustment.reason}
              onChange={(e) => setAdjustment({ ...adjustment, reason: e.target.value })}
            />
          </SGrid>
        </FormModal>
      )}
      {isReceiving && (
        <FormModal
          title="Prijem bez narudžbenice"
          description="Početno stanje ili hitna kupovina. Rok i šifra lota se prepisuju sa deklaracije."
          onClose={() => {
            setIsReceiving(false);
            receive.reset();
          }}
          onSubmit={() => receive.mutate()}
          submitLabel="Primi na stanje"
          submitting={receive.isPending}
          submitDisabled={
            !receipt.item || !receipt.quantity || !receipt.totalNetCost || !receipt.lotCode
          }
          error={receive.error}
        >
          <SGrid $min={180}>
            <Select
              label="Stavka"
              placeholder="Izaberite"
              value={receipt.item}
              onChange={(e) => setReceipt({ ...receipt, item: e.target.value })}
              options={itemOptions}
            />
            <Input
              label="Količina"
              inputMode="decimal"
              value={receipt.quantity}
              onChange={(e) => setReceipt({ ...receipt, quantity: e.target.value })}
            />
            <Select
              label="Jedinica"
              value={receipt.unit}
              onChange={(e) => setReceipt({ ...receipt, unit: e.target.value })}
              options={Object.entries(UNIT_LABELS).map(([value, label]) => ({ value, label }))}
            />
            <Input
              label="Ukupno bez PDV-a (RSD)"
              inputMode="decimal"
              value={receipt.totalNetCost}
              onChange={(e) => setReceipt({ ...receipt, totalNetCost: e.target.value })}
            />
            <Input
              label="Šifra lota"
              value={receipt.lotCode}
              onChange={(e) => setReceipt({ ...receipt, lotCode: e.target.value })}
            />
            <Input
              label="Upotrebiti do"
              type="date"
              value={receipt.expiryDate}
              onChange={(e) => setReceipt({ ...receipt, expiryDate: e.target.value })}
            />
            <Select
              label="Lokacija"
              value={receipt.storageLocationId}
              onChange={(e) => setReceipt({ ...receipt, storageLocationId: e.target.value })}
              options={[
                { value: '', label: 'Bez lokacije' },
                ...(locations.data ?? []).map((l) => ({ value: l.id, label: l.name })),
              ]}
            />
            <Input
              label="Razlog"
              value={receipt.reason}
              onChange={(e) => setReceipt({ ...receipt, reason: e.target.value })}
            />
          </SGrid>
        </FormModal>
      )}
      {historyLot && kitchenId && (
        <Modal open size="lg" title="Istorija lota" onClose={() => setHistoryLot(null)}>
          <MovementTable kitchenId={kitchenId} lotId={historyLot} />
        </Modal>
      )}
    </SStack>
  );
};
