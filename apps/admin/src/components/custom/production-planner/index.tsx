'use client';

import { unwrap } from '@fitpack/api-client';
import { formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, Button, ButtonLink, Card, Input, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatQty, TIER_LABELS } from '@/lib/catalog';
import {
  KITCHEN_KEYS,
  localToday,
  plusDays,
  positive,
  SELECTION_STATUS_LABELS,
} from '@/lib/kitchen';
import { useCan } from '@/lib/session';
import {
  SDefinitionList,
  SMuted,
  SNum,
  SRow,
  SSectionHeader,
  SSectionTitle,
  SStack,
} from '../catalog-layout';
import { BatchBoard } from '../batch-board';
import { KitchenPicker } from '../kitchen-picker';
import type { TProductionPlannerProps } from './types';

/**
 * Production planning for one dispatch date (spec §12.1): what leaves the kitchen that day,
 * what blocks the lock, what it needs versus usable stock, then the locked batches.
 */
export const ProductionPlanner = ({ mode = 'plan' }: TProductionPlannerProps) => {
  const can = useCan();
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [date, setDate] = useState(() => plusDays(localToday(), 1));
  const preview = useQuery({
    queryKey: KITCHEN_KEYS.preview(kitchenId, date),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/production/preview', {
          params: { path: { id: kitchenId! }, query: { date } },
        }),
      ),
    enabled: !!kitchenId && /^\d{4}-\d{2}-\d{2}$/.test(date),
  });
  const lock = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/admin/production-plans', { body: { kitchenId: kitchenId!, date } })),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: KITCHEN_KEYS.preview(kitchenId, date) }),
  });
  const p = preview.data;
  const shortages = p?.needs.filter((n) => positive(n.shortage)) ?? [];

  return (
    <SStack>
      <SRow>
        <KitchenPicker value={kitchenId} onChange={setKitchenId} />
        <Input
          label="Datum otpreme"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </SRow>
      {preview.isPending && kitchenId && <Skeleton height={200} />}
      {preview.error && <Alert tone="danger">{errorMessage(preview.error)}</Alert>}
      {p && (
        <>
          <Card as="section" padding="lg" aria-labelledby="demand">
            <SSectionHeader>
              <div>
                <SSectionTitle id="demand">Obroci za {formatLocalDate(date)}</SSectionTitle>
                <p>
                  Svi obroci koji se tog dana isporučuju (i dostava uveče za sutra i kutije za dva
                  dana). Proizvodnja se zaključava kada prođu rokovi za izbor i nijedan obrok nije
                  nerešen.
                </p>
              </div>
              {p.planId ? (
                <Badge tone="success">Zaključano</Badge>
              ) : (
                <Badge tone={p.canLock ? 'accent' : 'warning'}>
                  {p.canLock ? 'Spremno' : 'Nije spremno'}
                </Badge>
              )}
            </SSectionHeader>
            <SDefinitionList>
              <dt>Dani obroka</dt>
              <dd>
                <SNum>{p.dayCount}</SNum>
              </dd>
              <dt>Rok za izbor nije prošao</dt>
              <dd>
                <SNum>{p.notLocked}</SNum>
              </dd>
              <dt>Nerešeni obroci</dt>
              <dd>
                <SNum>{p.blocked.length}</SNum>
              </dd>
              <dt>Porcija ukupno</dt>
              <dd>
                <SNum>{p.lines.reduce((n, l) => n + l.portions, 0)}</SNum>
              </dd>
            </SDefinitionList>
            {p.issues.length > 0 && <Alert tone="danger">{p.issues.join(' · ')}</Alert>}
            {lock.error && (
              <Alert tone="danger">
                {[errorMessage(lock.error), ...errorLines(lock.error)].join(' ')}
              </Alert>
            )}
            {mode === 'plan' && !p.planId && can('production.lock') && (
              <SRow>
                <Button
                  onClick={() => lock.mutate()}
                  loading={lock.isPending}
                  disabled={!p.canLock}
                >
                  Zaključaj proizvodnju
                </Button>
                <SMuted>
                  Posle zaključavanja obroci se ne menjaju; dan se računa kao iskorišćen.
                </SMuted>
              </SRow>
            )}
          </Card>

          {p.blocked.length > 0 && (
            <Card as="section" padding="lg" aria-labelledby="blocked">
              <SSectionHeader>
                <SSectionTitle id="blocked">Šta blokira zaključavanje</SSectionTitle>
                <ButtonLink href="/change-requests" variant="outline" size="sm">
                  Zahtevi za izmenu
                </ButtonLink>
              </SSectionHeader>
              <Table caption="Nerešeni obroci">
                <thead>
                  <tr>
                    <th scope="col">Porudžbina</th>
                    <th scope="col">Dan</th>
                    <th scope="col">Obrok</th>
                    <th scope="col">Stanje</th>
                  </tr>
                </thead>
                <tbody>
                  {p.blocked.map((b) => (
                    <tr key={`${b.consumptionDayId}-${b.slotLabel}`}>
                      <td>
                        <SNum>{b.customer}</SNum>
                      </td>
                      <td>{formatLocalDate(b.date)}</td>
                      <td>{b.slotLabel}</td>
                      <td>
                        <Badge tone={b.status === 'SAFETY_REVIEW' ? 'danger' : 'warning'}>
                          {SELECTION_STATUS_LABELS[b.status] ?? b.status}
                        </Badge>{' '}
                        <SMuted>{b.reason}</SMuted>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}

          <Card as="section" padding="lg" aria-labelledby="lines">
            <SSectionHeader>
              <SSectionTitle id="lines">Recepti i porcije</SSectionTitle>
            </SSectionHeader>
            <Table caption="Porcije po receptu">
              <thead>
                <tr>
                  <th scope="col">Recept</th>
                  <th scope="col">Porcija</th>
                  <th scope="col">Obroci</th>
                  <th scope="col">Broj</th>
                </tr>
              </thead>
              <tbody>
                {p.lines.map((l) => (
                  <tr key={`${l.recipeVersionId}-${l.portionTier}`}>
                    <td>{l.recipeName}</td>
                    <td>{TIER_LABELS[l.portionTier as keyof typeof TIER_LABELS]}</td>
                    <td>{l.slots.join(', ')}</td>
                    <td>
                      <SNum>{l.portions}</SNum>
                    </td>
                  </tr>
                ))}
                {p.lines.length === 0 && (
                  <tr>
                    <td colSpan={4}>
                      <SMuted>Nema obroka za ovaj datum.</SMuted>
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </Card>

          {!p.planId && p.needs.length > 0 && (
            <Card as="section" padding="lg" aria-labelledby="needs">
              <SSectionHeader>
                <div>
                  <SSectionTitle id="needs">Potrebne namirnice i ambalaža</SSectionTitle>
                  <p>
                    Nabavna količina (posle čišćenja i kuvanja), naspram slobodnih zaliha koje važe
                    tog dana.
                  </p>
                </div>
                {shortages.length > 0 && (
                  <ButtonLink href="/procurement" variant="outline" size="sm">
                    Trebovanje ({shortages.length})
                  </ButtonLink>
                )}
              </SSectionHeader>
              <Table caption="Potrebe naspram zaliha">
                <thead>
                  <tr>
                    <th scope="col">Stavka</th>
                    <th scope="col">Potrebno</th>
                    <th scope="col">Slobodno</th>
                    <th scope="col">Nedostaje</th>
                  </tr>
                </thead>
                <tbody>
                  {p.needs.map((n) => (
                    <tr key={n.ingredientId ?? n.packagingSkuId}>
                      <td>{n.name}</td>
                      <td>
                        <SNum>{formatQty(n.required, n.canonicalUnit)}</SNum>
                      </td>
                      <td>
                        <SNum>{formatQty(n.available, n.canonicalUnit)}</SNum>
                      </td>
                      <td>
                        {positive(n.shortage) ? (
                          <Badge tone="danger">{formatQty(n.shortage, n.canonicalUnit)}</Badge>
                        ) : (
                          <Badge tone="success">dovoljno</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}

          {p.planId && <BatchBoard planId={p.planId} />}
        </>
      )}
    </SStack>
  );
};
