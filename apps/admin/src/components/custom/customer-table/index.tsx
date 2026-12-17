'use client';

import { ApiError, unwrap } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { Alert, Badge, Button, Icon, Input, Table } from '@fitpack/ui-web';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useCan } from '@/lib/session';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { SMuted } from '../catalog-layout';
import { CustomerCityModal } from '../city-change';
import { SPager, SToolbar } from './styles';

const PAGE_SIZE = 25;
const STATE_LABELS: Record<string, string> = {
  NOT_STARTED: 'Nije počeo',
  PROFILE: 'Osnovni podaci',
  ADDRESS: 'Adresa',
  COMPLETE: 'Završeno',
};

export const CustomerTable = () => {
  const can = useCan();
  const canWrite = can('customers.write');
  const [moving, setMoving] = useState<{ id: string; name: string } | null>(null);
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState('');
  const search = useDebouncedValue(draft.trim());
  // A new search starts on the first page (adjusted while rendering, as React recommends).
  const [searched, setSearched] = useState(search);
  if (search !== searched) {
    setSearched(search);
    setPage(1);
  }
  const query = useQuery({
    queryKey: ['admin', 'customers', page, search],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/customers', {
          params: { query: { page, pageSize: PAGE_SIZE, ...(search ? { search } : {}) } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
  const totalPages = query.data ? Math.max(1, Math.ceil(query.data.total / PAGE_SIZE)) : 1;

  if (query.isError)
    return (
      <Alert tone="danger">
        {query.error instanceof ApiError ? query.error.message : t('common.errorGeneric')}
      </Alert>
    );
  return (
    <>
      <SToolbar role="search" onSubmit={(e) => e.preventDefault()}>
        <Input
          label="Pretraga (e-pošta ili ime)"
          type="search"
          startAdornment={<Icon name="search" />}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
      </SToolbar>
      <Table caption="Kupci" aria-busy={query.isFetching}>
        <thead>
          <tr>
            <th scope="col">E-pošta</th>
            <th scope="col">Ime</th>
            <th scope="col">Potvrđen</th>
            <th scope="col">Podešavanje</th>
            <th scope="col">Grad</th>
            <th scope="col">Adrese</th>
            <th scope="col">Registrovan</th>
          </tr>
        </thead>
        <tbody>
          {query.data?.items.length === 0 && (
            <tr>
              <td colSpan={7}>Nema kupaca{search ? ' za ovu pretragu' : ''}.</td>
            </tr>
          )}
          {query.data?.items.map((c) => (
            <tr key={c.id}>
              <td>{c.email}</td>
              <td>
                {c.displayName ?? '—'}
                {c.householdMember && (
                  <>
                    {' '}
                    <Badge
                      tone="info"
                      title="Član domaćinstva: nalog i e-pošta vlasnika iz prve kolone"
                    >
                      Domaćinstvo
                    </Badge>
                  </>
                )}
              </td>
              <td>{c.householdMember ? '—' : c.emailVerified ? 'Da' : 'Ne'}</td>
              <td>{STATE_LABELS[c.onboardingState] ?? c.onboardingState}</td>
              <td>
                {c.cityName ?? <SMuted>—</SMuted>}
                {canWrite && (
                  <>
                    {' '}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setMoving({ id: c.id, name: c.displayName ?? c.email })}
                    >
                      Promeni
                    </Button>
                  </>
                )}
              </td>
              <td>{c.addressCount}</td>
              <td>
                {new Date(c.createdAt).toLocaleDateString('sr-Latn-RS', {
                  timeZone: 'Europe/Belgrade',
                })}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      <SPager aria-label="Stranice">
        <Button variant="secondary" onClick={() => setPage((p) => p - 1)} disabled={page <= 1}>
          {t('common.back')}
        </Button>
        <span>
          Strana {page} od {totalPages} · ukupno {query.data?.total ?? 0}
        </span>
        <Button
          variant="secondary"
          onClick={() => setPage((p) => p + 1)}
          disabled={page >= totalPages}
        >
          Sledeća
        </Button>
      </SPager>
      <CustomerCityModal customer={moving} onClose={() => setMoving(null)} />
    </>
  );
};
