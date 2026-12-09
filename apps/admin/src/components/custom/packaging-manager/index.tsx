'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Checkbox, Input, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { CATALOG_KEYS, errorMessage, fieldError, formatDate, toDecimal } from '@/lib/catalog';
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
  const [priceFor, setPriceFor] = useState<string | null>(null);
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
      {query.isError && <Alert tone="danger">{errorMessage(query.error)}</Alert>}
      {addPrice.isError && <Alert tone="danger">{errorMessage(addPrice.error)}</Alert>}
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
                {canWrite &&
                  (priceFor === p.id ? (
                    <SRow>
                      <Input
                        label="Nova cena"
                        hideLabel
                        endAdornment="RSD"
                        inputMode="decimal"
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                      />
                      <Button
                        size="sm"
                        onClick={() => addPrice.mutate(p.id)}
                        loading={addPrice.isPending}
                        disabled={!newPrice}
                      >
                        Sačuvaj
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setPriceFor(null)}>
                        Otkaži
                      </Button>
                    </SRow>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setPriceFor(p.id)}>
                      Nova cena
                    </Button>
                  ))}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      {canWrite && (
        <Card as="section" padding="lg" aria-labelledby="new-packaging">
          <SSectionHeader>
            <SSectionTitle id="new-packaging">Nova ambalaža</SSectionTitle>
          </SSectionHeader>
          <form
            method="post"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <SStack $gap={4}>
              {create.isError && <Alert tone="danger">{errorMessage(create.error)}</Alert>}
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
              <SRow>
                <Button
                  type="submit"
                  loading={create.isPending}
                  disabled={!form.name || !form.code}
                >
                  Sačuvaj ambalažu
                </Button>
              </SRow>
            </SStack>
          </form>
        </Card>
      )}
    </SStack>
  );
};
