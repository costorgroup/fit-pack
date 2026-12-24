'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Checkbox, Input, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { CATALOG_KEYS, errorMessage, fieldError, formatDate, toDecimal } from '@/lib/catalog';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SNum, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { PageAction } from '../page-action';

type TPackagingRow = { id: string; name: string };

const rsd4 = new Intl.NumberFormat('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const PackagingManager = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: CATALOG_KEYS.packaging,
    queryFn: () => unwrap(api.GET('/v1/admin/packaging')),
  });
  const [form, setForm] = useState({
    code: '',
    name: '',
    material: '',
    unitAmount: '',
    vat: '20.00',
    foodContactApproved: false,
  });
  const [priceFor, setPriceFor] = useState<TPackagingRow | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newPrice, setNewPrice] = useState('');
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const refresh = () => queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.packaging });
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/packaging', {
          body: {
            code: form.code.trim().toUpperCase(),
            name: form.name,
            material: form.material || null,
            foodContactApproved: form.foodContactApproved,
            ...(form.unitAmount
              ? {
                  initialPrice: {
                    unitAmount: toDecimal(form.unitAmount) ?? '',
                    vatRatePercent: toDecimal(form.vat) ?? '0',
                  },
                }
              : {}),
          },
        }),
      ),
    onSuccess: async () => {
      await refresh();
      setIsCreating(false);
      setForm({
        code: '',
        name: '',
        material: '',
        unitAmount: '',
        vat: '20.00',
        foodContactApproved: false,
      });
    },
  });
  const addPrice = useMutation({
    mutationFn: (id: string) =>
      unwrap(
        api.POST('/v1/admin/packaging/{id}/prices', {
          params: { path: { id } },
          body: { unitAmount: toDecimal(newPrice) ?? '', vatRatePercent: '20.00' },
        }),
      ),
    onSuccess: async () => {
      await refresh();
      setPriceFor(null);
      setNewPrice('');
    },
  });
  const canWrite = can('suppliers.write');
  return (
    <SStack>
      {canWrite && (
        <PageAction>
          <Button onClick={() => setIsCreating(true)}>Nova ambalaža</Button>
        </PageAction>
      )}
      {query.isError && <Alert tone="danger">{errorMessage(query.error)}</Alert>}
      <Table caption="Ambalaža" aria-busy={query.isFetching}>
        <thead>
          <tr>
            <th scope="col">Ambalaža</th>
            <th scope="col">Materijal</th>
            <th scope="col">Cena po komadu</th>
            <th scope="col">Kontakt sa hranom</th>
            <th scope="col">Radnje</th>
          </tr>
        </thead>
        <tbody>
          {query.data?.map((p) => (
            <tr key={p.id}>
              <td>
                <strong>{p.name}</strong>
                <br />
                <SMuted>{p.code}</SMuted>
              </td>
              <td>{p.material ?? '—'}</td>
              <td>
                <SNum>
                  {p.currentPrice ? `${rsd4.format(Number(p.currentPrice.unitAmount))} RSD` : '—'}
                </SNum>
                {p.currentPrice && (
                  <>
                    <br />
                    <SMuted>od {formatDate(p.currentPrice.validFrom)}</SMuted>
                  </>
                )}
              </td>
              <td>
                {p.foodContactApproved ? (
                  <Badge tone="success">Odobrena</Badge>
                ) : (
                  <Badge tone="warning">Nije potvrđeno</Badge>
                )}
              </td>
              <td>
                {canWrite && (
                  <Button size="sm" variant="secondary" onClick={() => setPriceFor(p)}>
                    Nova cena
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      {isCreating && (
        <FormModal
          title="Nova ambalaža"
          onClose={() => setIsCreating(false)}
          onSubmit={() => create.mutate()}
          submitLabel="Sačuvaj ambalažu"
          submitting={create.isPending}
          submitDisabled={!form.name || !form.code}
          error={create.error}
        >
          <SGrid $min={200}>
            <Input
              label="Naziv"
              value={form.name}
              onChange={set('name')}
              error={fieldError(create.error, 'name')}
            />
            <Input
              label="Šifra"
              value={form.code}
              onChange={set('code')}
              error={fieldError(create.error, 'code')}
            />
            <Input label="Materijal" value={form.material} onChange={set('material')} />
            <Input
              label="Cena po komadu"
              endAdornment="RSD"
              inputMode="decimal"
              value={form.unitAmount}
              onChange={set('unitAmount')}
              hint="bez PDV-a"
            />
          </SGrid>
          <Checkbox
            label="Potvrđeno da je pogodna za kontakt sa hranom (izjava o usklađenosti)"
            checked={form.foodContactApproved}
            onChange={(e) => setForm((f) => ({ ...f, foodContactApproved: e.target.checked }))}
          />
        </FormModal>
      )}
      {priceFor && (
        <FormModal
          title="Nova cena"
          description={`${priceFor.name}. Važi od sada; stara cena ostaje u istoriji.`}
          size="sm"
          onClose={() => setPriceFor(null)}
          onSubmit={() => addPrice.mutate(priceFor.id)}
          submitting={addPrice.isPending}
          submitDisabled={!newPrice}
          error={addPrice.error}
        >
          <Input
            label="Cena po komadu"
            hint="bez PDV-a"
            endAdornment="RSD"
            inputMode="decimal"
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
          />
        </FormModal>
      )}
    </SStack>
  );
};
