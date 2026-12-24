'use client';

import { type TProcurementItem, type TProcurementPlan, unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  Input,
  Select,
  Table,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatQty, formatRsd } from '@/lib/catalog';
import { KITCHEN_KEYS, localToday, plusDays, positive } from '@/lib/kitchen';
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
import { FormModal } from '../form-modal';
import { KitchenPicker } from '../kitchen-picker';
import { PageAction } from '../page-action';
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
  const [isCreating, setIsCreating] = useState(false);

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
    onSuccess: (p) => {
      onPlan(p);
      setIsCreating(false);
    },
  });
  const approve = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/v1/admin/procurement-plans/{id}/approve', { params: { path: { id } } })),
    onSuccess: (p) => {
      onPlan(p);
      void queryClient.invalidateQueries({ queryKey: KITCHEN_KEYS.orders(kitchenId) });
    },
  });
  const error = approve.error;
  const canApprove = can('procurement.approve');
  const items = plan?.items.filter((i) => positive(i.shortage) || i.packs > 0) ?? [];
  const covered = (plan?.items.length ?? 0) - items.length;

  return (
    <SStack>
      {canApprove && kitchenId && (
        <PageAction>
          <Button onClick={() => setIsCreating(true)}>Novo trebovanje</Button>
        </PageAction>
      )}
      <SGrid>
        <KitchenPicker value={kitchenId} onChange={setKitchenId} />
        {plan && (plans.data?.length ?? 0) > 1 && (
          <Select
            label="Trebovanje"
            value={plan.id}
            onChange={(e) => setPlanId(e.target.value)}
            options={(plans.data ?? []).map((p) => ({
              value: p.id,
              label: `${formatLocalDate(p.fromDate, false)}–${formatLocalDate(p.toDate, false)} · ${p.status === 'APPROVED' ? 'odobreno' : 'nacrt'}`,
            }))}
          />
        )}
      </SGrid>
      {error && (
        <Alert tone="danger">{[errorMessage(error), ...errorLines(error)].join(' ')}</Alert>
      )}
      {isCreating && (
        <FormModal
          title="Novo trebovanje"
          description="Nedostaje = potreba + rezerva − slobodne zalihe − otvorene narudžbenice, zaokruženo na cela pakovanja dobavljača."
          onClose={() => setIsCreating(false)}
          onSubmit={() => generate.mutate()}
          submitLabel="Izračunaj"
          submitting={generate.isPending}
          error={generate.error}
        >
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
          </SGrid>
        </FormModal>
      )}
      {plans.data?.length === 0 && (
        <SMuted>
          Još nema trebovanja za ovu kuhinju. Napravite prvo dugmetom „Novo trebovanje“.
        </SMuted>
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
          {plan.status === 'APPROVED' && (
            <SRow>
              <ButtonLink href="/procurement/orders" variant="outline" size="sm">
                Otvori narudžbenice
              </ButtonLink>
            </SRow>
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
    </SStack>
  );
};
