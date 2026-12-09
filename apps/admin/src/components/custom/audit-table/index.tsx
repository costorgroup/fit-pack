'use client';

import { ApiError, unwrap } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { Alert, Button, Table } from '@fitpack/ui-web';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { SPager } from '../customer-table/styles';

const PAGE_SIZE = 50;

const summarize = (value: unknown) => (value ? JSON.stringify(value) : '');

export const AuditTable = () => {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['admin', 'audit', page],
    queryFn: () =>
      unwrap(api.GET('/v1/admin/audit', { params: { query: { page, pageSize: PAGE_SIZE } } })),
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
      <Table caption="Revizioni trag" aria-busy={query.isFetching}>
        <thead>
          <tr>
            <th scope="col">Vreme</th>
            <th scope="col">Radnja</th>
            <th scope="col">Izvršilac</th>
            <th scope="col">Objekat</th>
            <th scope="col">Razlog</th>
            <th scope="col">Promena</th>
          </tr>
        </thead>
        <tbody>
          {query.data?.items.map((e) => (
            <tr key={e.id}>
              <td>
                {new Date(e.createdAt).toLocaleString('sr-Latn-RS', {
                  timeZone: 'Europe/Belgrade',
                })}
              </td>
              <td>
                <code>{e.action}</code>
              </td>
              <td>{e.actorEmail ?? 'sistem'}</td>
              <td>
                {e.entityType}
                {e.entityId ? ` · ${e.entityId.slice(0, 8)}` : ''}
              </td>
              <td>{e.reason ?? '—'}</td>
              <td>
                <code>
                  {summarize(e.before)}
                  {e.before && e.after ? ' → ' : ''}
                  {summarize(e.after)}
                </code>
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
          Strana {page} od {totalPages}
        </span>
        <Button
          variant="secondary"
          onClick={() => setPage((p) => p + 1)}
          disabled={page >= totalPages}
        >
          Sledeća
        </Button>
      </SPager>
    </>
  );
};
