'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Input, Select, Table } from '@fitpack/ui-web';
import type { Route } from 'next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, toDecimal } from '@/lib/catalog';
import { BOOK_STATUS_LABELS, formatDateTime, PLAN_KEYS } from '@/lib/plans';
import { useCan } from '@/lib/session';
import {
  SGrid,
  SMuted,
  SRow,
  SRowLink,
  SSectionHeader,
  SSectionTitle,
  SStack,
} from '../catalog-layout';

const CreateBook = ({ onDone }: { onDone: () => void }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const cities = useQuery({
    queryKey: PLAN_KEYS.cities,
    queryFn: () => unwrap(api.GET('/v1/public/cities')),
  });
  const books = useQuery({
    queryKey: PLAN_KEYS.books,
    queryFn: () => unwrap(api.GET('/v1/admin/price-books')),
  });
  const [form, setForm] = useState({ cityId: '', name: '', vat: '20', cloneFromId: '' });
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/price-books', {
          body: {
            cityId: form.cityId,
            name: form.name,
            defaultVatRatePercent: toDecimal(form.vat) ?? '0',
            cloneFromId: form.cloneFromId || undefined,
          },
        }),
      ),
    onSuccess: async (book) => {
      await queryClient.invalidateQueries({ queryKey: PLAN_KEYS.books });
      onDone();
      router.push(`/price-books/${book.id}` as Route);
    },
  });
  return (
    <Card as="section" padding="lg" aria-labelledby="new-book">
      <SSectionHeader>
        <SSectionTitle id="new-book">Novi nacrt cenovnika</SSectionTitle>
      </SSectionHeader>
      <SStack $gap={4}>
        {create.isError && (
          <Alert tone="danger">
            {[errorMessage(create.error), ...errorLines(create.error)].join(' ')}
          </Alert>
        )}
        <SGrid $min={220}>
          <Select
            label="Grad"
            value={form.cityId}
            placeholder="Izaberite"
            onChange={(e) => setForm({ ...form, cityId: e.target.value, cloneFromId: '' })}
            options={(cities.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          />
          <Input
            label="Naziv"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            label="PDV (podrazumevani)"
            endAdornment="%"
            inputMode="decimal"
            value={form.vat}
            onChange={(e) => setForm({ ...form, vat: e.target.value })}
            hint="Potvrđuje računovođa."
          />
          <Select
            label="Kopiraj cene iz"
            value={form.cloneFromId}
            onChange={(e) => setForm({ ...form, cloneFromId: e.target.value })}
            options={[
              { value: '', label: '— prazan cenovnik —' },
              ...(books.data ?? [])
                .filter((b) => b.cityId === form.cityId)
                .map((b) => ({ value: b.id, label: b.name })),
            ]}
          />
        </SGrid>
        <SRow>
          <Button
            onClick={() => create.mutate()}
            loading={create.isPending}
            disabled={!form.cityId || !form.name}
          >
            Napravi nacrt
          </Button>
          <Button variant="ghost" onClick={onDone}>
            Otkaži
          </Button>
        </SRow>
      </SStack>
    </Card>
  );
};

/** Price books per city with their effective periods (spec §7.4). */
export const PriceBookList = () => {
  const can = useCan();
  const [creating, setCreating] = useState(false);
  const books = useQuery({
    queryKey: PLAN_KEYS.books,
    queryFn: () => unwrap(api.GET('/v1/admin/price-books')),
  });
  return (
    <SStack>
      {creating ? (
        <CreateBook onDone={() => setCreating(false)} />
      ) : (
        can('pricing.write') && (
          <SRow>
            <Button onClick={() => setCreating(true)}>Novi cenovnik</Button>
          </SRow>
        )
      )}
      {books.isError && <Alert tone="danger">{errorMessage(books.error)}</Alert>}
      <Table caption="Cenovnici" aria-busy={books.isFetching}>
        <thead>
          <tr>
            <th scope="col">Cenovnik</th>
            <th scope="col">Grad</th>
            <th scope="col">Važi</th>
            <th scope="col">Cena</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {(books.data ?? []).map((b) => (
            <tr key={b.id}>
              <th scope="row">
                <SRowLink href={`/price-books/${b.id}` as Route}>{b.name}</SRowLink>
              </th>
              <td>{b.cityName}</td>
              <td>
                {b.effectiveFrom ? (
                  <>
                    {formatDateTime(b.effectiveFrom)} –{' '}
                    {b.effectiveTo ? formatDateTime(b.effectiveTo) : '…'}
                  </>
                ) : (
                  <SMuted>—</SMuted>
                )}
              </td>
              <td>{b.priceCount}</td>
              <td>
                <SRow>
                  <Badge tone={b.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                    {BOOK_STATUS_LABELS[b.status as keyof typeof BOOK_STATUS_LABELS]}
                  </Badge>
                  {b.isCurrent && <Badge tone="accent">Važeći</Badge>}
                </SRow>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </SStack>
  );
};
