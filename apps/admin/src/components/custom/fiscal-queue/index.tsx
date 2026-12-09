'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Select, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatRsd } from '@/lib/catalog';
import { formatDateTime } from '@/lib/plans';
import {
  SDefinitionList,
  SMuted,
  SNum,
  SSectionHeader,
  SSectionTitle,
  SStack,
} from '../catalog-layout';

const TYPE_LABELS: Record<string, string> = {
  ADVANCE_SALE: 'Avansni račun',
  ADVANCE_REFUND: 'Refundacija avansa',
  NORMAL_SALE: 'Promet',
  NORMAL_REFUND: 'Refundacija prometa',
};
const TONES = { ISSUED: 'success', PENDING: 'warning', FAILED: 'danger' } as const;

/** Fiscal receipts queue (spec §13.4): issued, pending and failed, with staff retry. */
export const FiscalQueue = () => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');
  const key = ['admin', 'fiscal', status];
  const list = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/fiscal-documents', {
          params: { query: status ? { status: status as 'FAILED' } : {} },
        }),
      ),
  });
  const retry = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/v1/admin/fiscal-documents/{id}/retry', { params: { path: { id } } })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'fiscal'] }),
  });
  if (list.isPending) return <Skeleton height={300} />;
  if (list.error) return <Alert tone="danger">{errorMessage(list.error)}</Alert>;
  const d = list.data;
  return (
    <SStack>
      {d.isDevelopment && (
        <Alert tone="warning" title="Razvojna fiskalizacija">
          {d.providerLabel}. Brojevi računa počinju sa „DEV-” i ništa se ne šalje Poreskoj upravi.
          Pre prodaje je potreban ugovor sa ESIR provajderom i šema knjigovođe (avans, konačni
          račun, refundacija).
        </Alert>
      )}
      <Card as="section" padding="lg" aria-labelledby="fiscal">
        <SSectionHeader>
          <div>
            <SSectionTitle id="fiscal">Fiskalni računi</SSectionTitle>
            <p>
              Izdaju se automatski posle plaćanja, naplate pouzećem, završetka paketa i povraćaja;
              neuspeli se ponavljaju.
            </p>
          </div>
          <Select
            label="Stanje"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: '', label: 'Sva' },
              { value: 'PENDING', label: 'Čekaju' },
              { value: 'FAILED', label: 'Neuspeli' },
              { value: 'ISSUED', label: 'Izdati' },
            ]}
          />
        </SSectionHeader>
        <SDefinitionList>
          <dt>Čeka izdavanje</dt>
          <dd>{d.pending}</dd>
          <dt>Neuspeli</dt>
          <dd>{d.failed}</dd>
          <dt>Izdato danas</dt>
          <dd>{d.issuedToday}</dd>
        </SDefinitionList>
        {retry.error && <Alert tone="danger">{errorMessage(retry.error)}</Alert>}
        <Table caption="Fiskalni dokumenti">
          <thead>
            <tr>
              <th scope="col">Porudžbina</th>
              <th scope="col">Vrsta</th>
              <th scope="col">Iznos</th>
              <th scope="col">Broj računa</th>
              <th scope="col">Stanje</th>
            </tr>
          </thead>
          <tbody>
            {d.documents.map((doc) => (
              <tr key={doc.id}>
                <td>
                  <SNum>{doc.orderNumber}</SNum>
                  <br />
                  <SMuted>{formatDateTime(doc.createdAt)}</SMuted>
                </td>
                <td>
                  {TYPE_LABELS[doc.type] ?? doc.type}
                  <br />
                  <SMuted>
                    {doc.paymentMethod} · PDV {Number(doc.vatRatePercent)}%
                  </SMuted>
                </td>
                <td>
                  <SNum>{formatRsd(doc.amount)}</SNum>
                </td>
                <td>{doc.receiptNumber ? <SNum>{doc.receiptNumber}</SNum> : '—'}</td>
                <td>
                  <Badge tone={TONES[doc.status as keyof typeof TONES] ?? 'neutral'}>
                    {doc.status}
                  </Badge>
                  {doc.status !== 'ISSUED' && (
                    <>
                      <br />
                      <SMuted>
                        {doc.attempts} pokušaja{doc.lastError ? ` · ${doc.lastError}` : ''}
                      </SMuted>
                      <br />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => retry.mutate(doc.id)}
                        loading={retry.isPending && retry.variables === doc.id}
                      >
                        Pokušaj ponovo
                      </Button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </SStack>
  );
};
