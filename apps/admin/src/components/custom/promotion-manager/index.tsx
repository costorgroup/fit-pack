'use client';

import { type TPromotion, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Checkbox, Input, Select, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatRsd, toDecimal } from '@/lib/catalog';
import { formatDateTime, fromLocalInput, PLAN_KEYS, toLocalInput } from '@/lib/plans';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { PageAction } from '../page-action';

const PromotionForm = ({ initial, onDone }: { initial: TPromotion | null; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    code: initial?.code ?? '',
    name: initial?.name ?? '',
    kind: (initial?.kind ?? 'PERCENT') as 'PERCENT' | 'FIXED',
    value: initial?.value ?? '',
    maxDiscountAmount: initial?.maxDiscountAmount ?? '',
    minSubtotal: initial?.minSubtotal ?? '',
    validFrom: toLocalInput(initial ? new Date(initial.validFrom) : new Date()),
    validTo: initial?.validTo ? toLocalInput(new Date(initial.validTo)) : '',
    isActive: initial?.isActive ?? true,
    firstOrderOnly: initial?.firstOrderOnly ?? false,
    maxRedemptions: initial?.maxRedemptions ? String(initial.maxRedemptions) : '',
    perCustomerLimit: String(initial?.perCustomerLimit ?? 1),
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm({ ...form, [k]: e.target.value });
  const save = useMutation({
    mutationFn: () => {
      const body = {
        code: form.code,
        name: form.name,
        kind: form.kind,
        value: toDecimal(form.value) ?? '',
        maxDiscountAmount: toDecimal(form.maxDiscountAmount),
        minSubtotal: toDecimal(form.minSubtotal),
        validFrom: fromLocalInput(form.validFrom),
        validTo: form.validTo ? fromLocalInput(form.validTo) : null,
        isActive: form.isActive,
        firstOrderOnly: form.firstOrderOnly,
        maxRedemptions: form.maxRedemptions ? Number(form.maxRedemptions) : null,
        perCustomerLimit: Number(form.perCustomerLimit) || 1,
      };
      return unwrap(
        initial
          ? api.PUT('/v1/admin/promotions/{id}', { params: { path: { id: initial.id } }, body })
          : api.POST('/v1/admin/promotions', { body }),
      );
    },
    onSuccess: (rows) => {
      queryClient.setQueryData(PLAN_KEYS.promotions, rows);
      onDone();
    },
  });
  return (
    <FormModal
      title={initial ? `Promocija „${initial.code}“` : 'Nova promocija'}
      onClose={onDone}
      onSubmit={() => save.mutate()}
      submitLabel="Sačuvaj promociju"
      submitting={save.isPending}
      error={save.error}
    >
      <SGrid $min={200}>
        <Input
          label="Kod"
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
        />
        <Input label="Naziv" value={form.name} onChange={set('name')} />
        <Select
          label="Vrsta"
          value={form.kind}
          onChange={(e) => setForm({ ...form, kind: e.target.value as 'PERCENT' | 'FIXED' })}
          options={[
            { value: 'PERCENT', label: 'Procenat' },
            { value: 'FIXED', label: 'Fiksni iznos' },
          ]}
        />
        <Input
          label="Vrednost"
          inputMode="decimal"
          endAdornment={form.kind === 'PERCENT' ? '%' : 'RSD'}
          value={form.value}
          onChange={set('value')}
        />
        <Input
          label="Najveći popust"
          endAdornment="RSD"
          inputMode="decimal"
          value={form.maxDiscountAmount}
          onChange={set('maxDiscountAmount')}
        />
        <Input
          label="Minimalni iznos"
          endAdornment="RSD"
          inputMode="decimal"
          value={form.minSubtotal}
          onChange={set('minSubtotal')}
        />
        <Input
          label="Važi od"
          type="datetime-local"
          value={form.validFrom}
          onChange={set('validFrom')}
        />
        <Input
          label="Važi do (opciono)"
          type="datetime-local"
          value={form.validTo}
          onChange={set('validTo')}
        />
        <Input
          label="Ukupno korišćenja (opciono)"
          inputMode="numeric"
          value={form.maxRedemptions}
          onChange={set('maxRedemptions')}
        />
        <Input
          label="Po kupcu"
          inputMode="numeric"
          value={form.perCustomerLimit}
          onChange={set('perCustomerLimit')}
        />
      </SGrid>
      <SRow>
        <Checkbox
          label="Aktivna"
          checked={form.isActive}
          onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
        />
        <Checkbox
          label="Samo prva porudžbina"
          checked={form.firstOrderOnly}
          onChange={(e) => setForm({ ...form, firstOrderOnly: e.target.checked })}
        />
      </SRow>
    </FormModal>
  );
};

/** Promo codes; quotes cap every discount at the margin floor (spec §7.4). */
export const PromotionManager = () => {
  const promotions = useQuery({
    queryKey: PLAN_KEYS.promotions,
    queryFn: () => unwrap(api.GET('/v1/admin/promotions')),
  });
  const [editing, setEditing] = useState<TPromotion | 'new' | null>(null);
  return (
    <SStack>
      <PageAction>
        <Button onClick={() => setEditing('new')}>Nova promocija</Button>
      </PageAction>
      {editing && (
        <PromotionForm
          initial={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      )}
      {promotions.isError && <Alert tone="danger">{errorMessage(promotions.error)}</Alert>}
      <Table caption="Promocije">
        <thead>
          <tr>
            <th scope="col">Kod</th>
            <th scope="col">Popust</th>
            <th scope="col">Važi</th>
            <th scope="col">Status</th>
            <th scope="col">Radnje</th>
          </tr>
        </thead>
        <tbody>
          {(promotions.data ?? []).map((p) => (
            <tr key={p.id}>
              <th scope="row">
                {p.code} <SMuted>{p.name}</SMuted>
              </th>
              <td>
                {p.kind === 'PERCENT' ? `${p.value}%` : formatRsd(p.value)}
                {p.maxDiscountAmount ? (
                  <SMuted> · najviše {formatRsd(p.maxDiscountAmount)}</SMuted>
                ) : null}
              </td>
              <td>
                {formatDateTime(p.validFrom)} – {p.validTo ? formatDateTime(p.validTo) : '…'}
              </td>
              <td>
                <Badge tone={p.isActive ? 'success' : 'neutral'}>
                  {p.isActive ? 'Aktivna' : 'Neaktivna'}
                </Badge>
              </td>
              <td>
                <Button variant="secondary" onClick={() => setEditing(p)}>
                  Izmeni
                </Button>
              </td>
            </tr>
          ))}
          {promotions.data?.length === 0 && (
            <tr>
              <td colSpan={5}>
                <SMuted>Nema promocija.</SMuted>
              </td>
            </tr>
          )}
        </tbody>
      </Table>
    </SStack>
  );
};
