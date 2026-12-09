'use client';

import { type TCreateCostAssumption, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Input, Table, Textarea } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatRsd, toDecimal } from '@/lib/catalog';
import { formatDateTime, fromLocalInput, PLAN_KEYS, toLocalInput } from '@/lib/plans';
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

type TField = Exclude<keyof TCreateCostAssumption, 'effectiveFrom' | 'note'>;

const FIELDS: { key: TField; label: string; unit: string; hint: string }[] = [
  { key: 'laborPerMeal', label: 'Rad po obroku', unit: 'RSD', hint: 'Direktna priprema' },
  { key: 'energyPerMeal', label: 'Energija po obroku', unit: 'RSD', hint: 'Struja, gas, voda' },
  { key: 'packingPerMeal', label: 'Pakovanje po obroku', unit: 'RSD', hint: 'Rad pakovanja' },
  {
    key: 'deliveryCostPerDrop',
    label: 'Trošak po dostavi',
    unit: 'RSD',
    hint: 'Vozač, vozilo, gorivo ÷ broj stajališta',
  },
  { key: 'paymentFeePercent', label: 'Provizija plaćanja', unit: '%', hint: 'Od bruto iznosa' },
  {
    key: 'wasteAllowancePercent',
    label: 'Rezerva za otpad',
    unit: '%',
    hint: 'Od namirnica i ambalaže',
  },
  {
    key: 'overheadPerMeal',
    label: 'Opšti troškovi po obroku',
    unit: 'RSD',
    hint: 'Zakup, administracija, osiguranje',
  },
  {
    key: 'minContributionMarginPercent',
    label: 'Minimalna marža doprinosa',
    unit: '%',
    hint: 'Prag za objavu cena',
  },
];

/** Effective-dated cost assumptions per kitchen; history is append-only (spec §8.2). */
export const CostAssumptions = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const rows = useQuery({
    queryKey: PLAN_KEYS.costs(kitchenId ?? ''),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/cost-assumptions', {
          params: { path: { id: kitchenId! } },
        }),
      ),
    enabled: !!kitchenId,
  });
  const current = rows.data?.find((r) => r.isCurrent);
  const [form, setForm] = useState<Record<string, string>>({});
  const [effectiveFrom, setEffectiveFrom] = useState(() => toLocalInput());
  const [note, setNote] = useState('');
  const value = (k: TField) => form[k] ?? current?.[k] ?? '';
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/kitchens/{id}/cost-assumptions', {
          params: { path: { id: kitchenId! } },
          body: {
            effectiveFrom: fromLocalInput(effectiveFrom),
            note: note || undefined,
            ...(Object.fromEntries(
              FIELDS.map((f) => [f.key, toDecimal(value(f.key)) ?? '']),
            ) as Record<TField, string>),
          },
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(PLAN_KEYS.costs(kitchenId!), data);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'price-book'] });
      setForm({});
      setNote('');
    },
  });

  return (
    <SStack>
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {rows.isError && <Alert tone="danger">{errorMessage(rows.error)}</Alert>}
      {rows.data && !current && (
        <Alert tone="warning">
          Kuhinja nema važeće pretpostavke — marže u cenovnicima su „trošak nepoznat”.
        </Alert>
      )}
      {can('pricing.write') && kitchenId && (
        <Card as="section" padding="lg" aria-labelledby="new-costs">
          <SSectionHeader>
            <div>
              <SSectionTitle id="new-costs">Nove pretpostavke</SSectionTitle>
              <p>
                Neto iznosi bez PDV-a. Ne unosite iste troškove dva puta (npr. rad u pripremi i u
                opštim troškovima). Stare vrednosti ostaju u istoriji.
              </p>
            </div>
          </SSectionHeader>
          <SStack $gap={4}>
            {save.isError && (
              <Alert tone="danger">
                {[errorMessage(save.error), ...errorLines(save.error)].join(' ')}
              </Alert>
            )}
            <SGrid $min={220}>
              {FIELDS.map((f) => (
                <Input
                  key={f.key}
                  label={f.label}
                  hint={f.hint}
                  endAdornment={f.unit}
                  inputMode="decimal"
                  value={value(f.key)}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                />
              ))}
              <Input
                label="Važi od"
                type="datetime-local"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
              />
            </SGrid>
            <Textarea
              label="Napomena / izvor"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <SRow>
              <Button onClick={() => save.mutate()} loading={save.isPending}>
                Sačuvaj pretpostavke
              </Button>
            </SRow>
          </SStack>
        </Card>
      )}
      {rows.data && rows.data.length > 0 && (
        <Table caption="Istorija pretpostavki">
          <thead>
            <tr>
              <th scope="col">Važi od</th>
              <th scope="col">Rad + energija</th>
              <th scope="col">Pakovanje</th>
              <th scope="col">Dostava</th>
              <th scope="col">Provizija</th>
              <th scope="col">Otpad</th>
              <th scope="col">Opšti</th>
              <th scope="col">Min. marža</th>
              <th scope="col">Napomena</th>
            </tr>
          </thead>
          <tbody>
            {rows.data.map((r) => (
              <tr key={r.id}>
                <th scope="row">
                  {formatDateTime(r.effectiveFrom)}{' '}
                  {r.isCurrent && <Badge tone="accent">Važeće</Badge>}
                </th>
                <td>
                  <SNum>
                    {formatRsd(r.laborPerMeal)} + {formatRsd(r.energyPerMeal)}
                  </SNum>
                </td>
                <td>
                  <SNum>{formatRsd(r.packingPerMeal)}</SNum>
                </td>
                <td>
                  <SNum>{formatRsd(r.deliveryCostPerDrop)}</SNum>
                </td>
                <td>
                  <SNum>{r.paymentFeePercent}%</SNum>
                </td>
                <td>
                  <SNum>{r.wasteAllowancePercent}%</SNum>
                </td>
                <td>
                  <SNum>{formatRsd(r.overheadPerMeal)}</SNum>
                </td>
                <td>
                  <SNum>{r.minContributionMarginPercent}%</SNum>
                </td>
                <td>
                  <SMuted>{r.note ?? '—'}</SMuted>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </SStack>
  );
};
