'use client';

import { type TProcurementItem, type TProcurementPlan, unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Checkbox, Input, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatQty, formatRsd } from '@/lib/catalog';
import {
  KITCHEN_KEYS,
  localToday,
  PO_STATUS_LABELS,
  plusDays,
  poTone,
  positive,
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
import { PurchaseOrderPanel } from '../purchase-order-panel';
import { SPacks } from './styles';

const PacksEditor = ({
  plan,
  item,
  onSaved,
}: {
  plan: TProcurementPlan;
  item: TProcurementItem;
  onSaved: (p: TProcurementPlan) => void;
}) => {
  const [packs, setPacks] = useState(String(item.packs));
  const [reason, setReason] = useState(item.overrideReason ?? '');
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/procurement-plans/{id}/items/{itemId}', {
          params: { path: { id: plan.id, itemId: item.id } },
          body: { packs: Number(packs), reason: reason || 'Bez izmene' },
        }),
      ),
    onSuccess: onSaved,
  });
  const changed = Number(packs) !== item.packs;
  return (
    <SPacks>
      <Input
        label={`Pakovanja: ${item.name}`}
        hideLabel
        inputMode="numeric"
        value={packs}
        onChange={(e) => setPacks(e.target.value.replace(/\D/g, ''))}
      />
      {changed && (
        <>
          <Input
            label="Razlog izmene"
            hideLabel
            placeholder="Razlog"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button
            size="sm"
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={reason.trim().length < 3 || !packs}
          >
            Sačuvaj
          </Button>
        </>
      )}
      {save.error && <SMuted>{errorMessage(save.error)}</SMuted>}
    </SPacks>
  );
};

/**
 * Requisitions (spec §12.2): committed demand from locked production, optional forecast,
 * stock and open orders, buffer and supplier pack rounding; approval creates purchase orders.
 */
export const ProcurementBoard = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [form, setForm] = useState(() => {
    const from = plusDays(localToday(), 1);
    return {
      fromDate: from,
      toDate: plusDays(from, 6),
      includeForecast: true,
      bufferPercent: '10',
    };
  });
  const [planId, setPlanId] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);

  const plans = useQuery({
    queryKey: KITCHEN_KEYS.procurementPlans(kitchenId),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/procurement-plans', {
          params: { path: { id: kitchenId! } },
        }),
      ),
    enabled: !!kitchenId,
  });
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
  const plan = plans.data?.find((p) => p.id === planId) ?? plans.data?.[0] ?? null;
  const onPlan = (p: TProcurementPlan) => {
    queryClient.setQueryData<TProcurementPlan[]>(
      KITCHEN_KEYS.procurementPlans(kitchenId),
      (old) => [p, ...(old ?? []).filter((x) => x.id !== p.id)],
    );
    setPlanId(p.id);
  };
  const generate = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/procurement-plans', {
          body: {
            kitchenId: kitchenId!,
            fromDate: form.fromDate,
            toDate: form.toDate,
            includeForecast: form.includeForecast,
            bufferPercent: Number(form.bufferPercent || 0),
          },
        }),
      ),
    onSuccess: onPlan,
  });
  const approve = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/v1/admin/procurement-plans/{id}/approve', { params: { path: { id } } })),
    onSuccess: (p) => {
      onPlan(p);
      void queryClient.invalidateQueries({ queryKey: KITCHEN_KEYS.orders(kitchenId) });
    },
  });
  const error = generate.error ?? approve.error;
  const canApprove = can('procurement.approve');
  const items = plan?.items.filter((i) => positive(i.shortage) || i.packs > 0) ?? [];
  const covered = (plan?.items.length ?? 0) - items.length;

  return (
    <SStack>
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {error && (
        <Alert tone="danger">{[errorMessage(error), ...errorLines(error)].join(' ')}</Alert>
      )}
      {canApprove && kitchenId && (
        <Card as="section" padding="lg" aria-labelledby="generate">
          <SSectionHeader>
            <div>
              <SSectionTitle id="generate">Novo trebovanje</SSectionTitle>
              <p>
                Nedostaje = potreba + rezerva − slobodne zalihe (koje važe do kraja perioda) −
                otvorene narudžbenice, zaokruženo na cela pakovanja dobavljača.
              </p>
            </div>
          </SSectionHeader>
          <SGrid $min={170}>
            <Input
              label="Od"
              type="date"
              value={form.fromDate}
              onChange={(e) => setForm({ ...form, fromDate: e.target.value })}
            />
            <Input
              label="Do"
              type="date"
              value={form.toDate}
              onChange={(e) => setForm({ ...form, toDate: e.target.value })}
            />
            <Input
              label="Rezerva (%)"
              inputMode="numeric"
              value={form.bufferPercent}
              onChange={(e) =>
                setForm({ ...form, bufferPercent: e.target.value.replace(/\D/g, '').slice(0, 3) })
              }
            />
            <Checkbox
              label="Uključi prognozu (izabrani obroci koji još nisu zaključani)"
              checked={form.includeForecast}
              onChange={(e) => setForm({ ...form, includeForecast: e.target.checked })}
            />
            <Button onClick={() => generate.mutate()} loading={generate.isPending}>
              Izračunaj
            </Button>
          </SGrid>
        </Card>
      )}

      {plans.data && plans.data.length > 0 && (
        <SRow>
          {plans.data.slice(0, 6).map((p) => (
            <Button
              key={p.id}
              size="sm"
              variant={p.id === plan?.id ? 'secondary' : 'ghost'}
              onClick={() => setPlanId(p.id)}
            >
              {formatLocalDate(p.fromDate, false)}–{formatLocalDate(p.toDate, false)} ·{' '}
              {p.status === 'APPROVED' ? 'odobreno' : 'nacrt'}
            </Button>
          ))}
        </SRow>
      )}

      {plan && (
        <Card as="section" padding="lg" aria-labelledby="plan">
          <SSectionHeader>
            <div>
              <SSectionTitle id="plan">
                Trebovanje {formatLocalDate(plan.fromDate)} – {formatLocalDate(plan.toDate)}
              </SSectionTitle>
              <p>
                Izračunato {formatInstant(plan.computedAt)} · rezerva {Number(plan.bufferPercent)}%
                · {plan.includeForecast ? 'sa prognozom' : 'samo zaključana proizvodnja'} · procena{' '}
                {formatRsd(plan.estimatedTotal)} bez PDV-a
              </p>
            </div>
            <Badge tone={plan.status === 'APPROVED' ? 'success' : 'neutral'}>
              {plan.status === 'APPROVED' ? 'Odobreno' : 'Nacrt'}
            </Badge>
          </SSectionHeader>
          {plan.notes.length > 0 && <Alert tone="info">{plan.notes.join(' ')}</Alert>}
          <Table caption="Stavke trebovanja">
            <thead>
              <tr>
                <th scope="col">Stavka</th>
                <th scope="col">Potreba</th>
                <th scope="col">Pokriveno</th>
                <th scope="col">Nedostaje</th>
                <th scope="col">Dobavljač</th>
                <th scope="col">Pakovanja</th>
                <th scope="col">Iznos</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td>
                    <SNum>
                      {formatQty(
                        (Number(i.committedDemand) + Number(i.forecastDemand)).toFixed(4),
                        i.canonicalUnit,
                      )}
                    </SNum>
                    <br />
                    <SMuted>
                      zaključano {formatQty(i.committedDemand)} · prognoza{' '}
                      {formatQty(i.forecastDemand)}
                    </SMuted>
                  </td>
                  <td>
                    <SNum>{formatQty(i.usableStock, i.canonicalUnit)}</SNum> zalihe
                    {positive(i.incoming) && (
                      <>
                        <br />
                        <SMuted>+ stiže {formatQty(i.incoming, i.canonicalUnit)}</SMuted>
                      </>
                    )}
                  </td>
                  <td>
                    <Badge tone="danger">{formatQty(i.shortage, i.canonicalUnit)}</Badge>
                  </td>
                  <td>
                    {i.supplierName ?? <Badge tone="warning">nema ponude</Badge>}
                    {i.packUnitLabel && (
                      <>
                        <br />
                        <SMuted>
                          {i.packUnitLabel} · {formatRsd(i.packPrice)}
                        </SMuted>
                      </>
                    )}
                  </td>
                  <td>
                    {plan.status === 'DRAFT' && canApprove && i.supplierName ? (
                      <PacksEditor
                        key={`${i.id}-${i.packs}`}
                        plan={plan}
                        item={i}
                        onSaved={onPlan}
                      />
                    ) : (
                      <SNum>{i.packs}</SNum>
                    )}
                    {i.packs !== i.proposedPacks && (
                      <SMuted>
                        {' '}
                        predlog {i.proposedPacks}
                        {i.overrideReason && <> · {i.overrideReason}</>}
                      </SMuted>
                    )}
                  </td>
                  <td>
                    <SNum>{formatRsd(i.estimatedCost)}</SNum>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <SMuted>Ništa ne nedostaje za ovaj period.</SMuted>
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          {covered > 0 && (
            <SMuted>{covered} stavki je pokriveno zalihama ili narudžbenicama.</SMuted>
          )}
          {plan.status === 'DRAFT' && canApprove && items.some((i) => i.packs > 0) && (
            <SRow>
              <Button onClick={() => approve.mutate(plan.id)} loading={approve.isPending}>
                Odobri i napravi narudžbenice
              </Button>
            </SRow>
          )}
        </Card>
      )}

      {orders.data && orders.data.length > 0 && (
        <Card as="section" padding="lg" aria-labelledby="orders">
          <SSectionHeader>
            <SSectionTitle id="orders">Narudžbenice</SSectionTitle>
          </SSectionHeader>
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
                    <Button
                      size="sm"
                      variant={o.id === orderId ? 'primary' : 'outline'}
                      onClick={() => setOrderId(o.id)}
                    >
                      Otvori
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      {orderId && <PurchaseOrderPanel key={orderId} orderId={orderId} />}
    </SStack>
  );
};
