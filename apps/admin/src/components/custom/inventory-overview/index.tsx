'use client';

import { type TStockItem, type TStockLot, unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Select, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { api } from '@/lib/api';
import {
  CATALOG_KEYS,
  errorLines,
  errorMessage,
  formatQty,
  formatUnitCost,
  toDecimal,
  UNIT_LABELS,
} from '@/lib/catalog';
import {
  formatExpiry,
  KITCHEN_KEYS,
  localToday,
  LOT_STATUS_LABELS,
  MOVEMENT_LABELS,
} from '@/lib/kitchen';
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
import { KitchenPicker } from '../kitchen-picker';
import { EMPTY_ADJUSTMENT, EMPTY_RECEIPT, expiryTone } from './data';

const nearestExpiry = (item: TStockItem) =>
  item.lots
    .map((l) => l.expiryDate)
    .filter((d): d is string => !!d)
    .sort()[0] ?? null;

/** Stock by item and lot, waste/corrections, receipts without an order, movement ledger. */
export const InventoryOverview = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const today = localToday();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [lot, setLot] = useState<{ item: TStockItem; lot: TStockLot } | null>(null);
  const [historyLot, setHistoryLot] = useState<string | null>(null);
  const [adjustment, setAdjustment] = useState(EMPTY_ADJUSTMENT);
  const [receipt, setReceipt] = useState(EMPTY_RECEIPT);

  const stock = useQuery({
    queryKey: KITCHEN_KEYS.stock(kitchenId),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/kitchens/{id}/stock', { params: { path: { id: kitchenId! } } })),
    enabled: !!kitchenId,
  });
  const movements = useQuery({
    queryKey: KITCHEN_KEYS.movements(kitchenId, historyLot),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/stock-movements', {
          params: { path: { id: kitchenId! }, query: historyLot ? { lotId: historyLot } : {} },
        }),
      ),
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
    },
  });
  const error = adjust.error ?? receive.error;
  const itemOptions = [
    ...(ingredients.data?.items ?? []).map((i) => ({ value: `i:${i.id}`, label: i.name })),
    ...(packaging.data ?? []).map((p) => ({ value: `p:${p.id}`, label: `${p.name} (ambalaža)` })),
  ];

  return (
    <SStack>
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {error && (
        <Alert tone="danger">{[errorMessage(error), ...errorLines(error)].join(' ')}</Alert>
      )}
      {stock.isPending && kitchenId && <Skeleton height={240} />}
      {stock.data && (
        <Card as="section" padding="lg" aria-labelledby="stock">
          <SSectionHeader>
            <div>
              <SSectionTitle id="stock">Stanje zaliha</SSectionTitle>
              <p>
                Stanje = zbir kretanja po lotu. Rezervisano je obećano proizvodnji; slobodno se može
                rezervisati (najpre lot kome rok najranije ističe).
              </p>
            </div>
          </SSectionHeader>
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
        </Card>
      )}

      {lot && canAdjust && (
        <Card as="section" padding="lg" aria-labelledby="adjust">
          <SSectionHeader>
            <div>
              <SSectionTitle id="adjust">
                {lot.item.name} · lot {lot.lot.lotCode}
              </SSectionTitle>
              <p>
                Na stanju {formatQty(lot.lot.onHand, lot.item.canonicalUnit)}, rezervisano{' '}
                {formatQty(lot.lot.reserved, lot.item.canonicalUnit)}. Količina u{' '}
                {UNIT_LABELS[lot.item.canonicalUnit as 'G'] ?? lot.item.canonicalUnit}; korekcija
                može biti negativna.
              </p>
            </div>
          </SSectionHeader>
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
          <SRow>
            <Button
              onClick={() => adjust.mutate()}
              loading={adjust.isPending}
              disabled={!adjustment.quantity || adjustment.reason.trim().length < 3}
            >
              Sačuvaj
            </Button>
            <Button variant="ghost" onClick={() => setLot(null)}>
              Odustani
            </Button>
          </SRow>
        </Card>
      )}

      {canAdjust && kitchenId && (
        <Card as="section" padding="lg" aria-labelledby="receive">
          <SSectionHeader>
            <div>
              <SSectionTitle id="receive">Prijem bez narudžbenice</SSectionTitle>
              <p>
                Početno stanje ili hitna kupovina. Rok i šifra lota se prepisuju sa deklaracije.
              </p>
            </div>
          </SSectionHeader>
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
          <SRow>
            <Button
              onClick={() => receive.mutate()}
              loading={receive.isPending}
              disabled={
                !receipt.item || !receipt.quantity || !receipt.totalNetCost || !receipt.lotCode
              }
            >
              Primi na stanje
            </Button>
          </SRow>
        </Card>
      )}

      {movements.data && (
        <Card as="section" padding="lg" aria-labelledby="movements">
          <SSectionHeader>
            <div>
              <SSectionTitle id="movements">Kretanja zaliha</SSectionTitle>
              <p>Knjiga se ne menja; ispravka je novo kretanje sa razlogom.</p>
            </div>
            {historyLot && (
              <Button size="sm" variant="ghost" onClick={() => setHistoryLot(null)}>
                Sva kretanja
              </Button>
            )}
          </SSectionHeader>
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
        </Card>
      )}
    </SStack>
  );
};
