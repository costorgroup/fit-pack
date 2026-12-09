'use client';

import { type TAdminPrivacyRequest, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Input, Skeleton } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { formatDateTime } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';

const KEY = ['admin', 'privacy-requests'] as const;
const LABELS = { PENDING: 'Čeka', COMPLETED: 'Anonimizovano', REJECTED: 'Odbijeno' } as const;
const TONES = { PENDING: 'warning', COMPLETED: 'success', REJECTED: 'neutral' } as const;

const RequestCard = ({ r }: { r: TAdminPrivacyRequest }) => {
  const can = useCan();
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const decide = useMutation({
    mutationFn: (action: 'complete' | 'reject') =>
      unwrap(
        action === 'complete'
          ? api.POST('/v1/admin/privacy-requests/{id}/complete', {
              params: { path: { id: r.id } },
              body: { note },
            })
          : api.POST('/v1/admin/privacy-requests/{id}/reject', {
              params: { path: { id: r.id } },
              body: { note },
            }),
      ),
    onSuccess: (data) => queryClient.setQueryData(KEY, data),
  });
  return (
    <Card as="li" padding="lg">
      <SStack $gap={3}>
        <SSectionHeader>
          <div>
            <SSectionTitle as="h3">{r.displayName ?? r.email}</SSectionTitle>
            <p>
              {r.email} · zatraženo {formatDateTime(r.createdAt)}
            </p>
          </div>
          <Badge tone={TONES[r.status as keyof typeof TONES] ?? 'neutral'}>
            {LABELS[r.status as keyof typeof LABELS] ?? r.status}
          </Badge>
        </SSectionHeader>
        {r.message && <SMuted>Poruka: {r.message}</SMuted>}
        {r.decisionNote && <SMuted>Odluka: {r.decisionNote}</SMuted>}
        {r.blockers.length > 0 && <Alert tone="warning">Još ne može: {r.blockers.join(' ')}</Alert>}
        {decide.error && <Alert tone="danger">{errorMessage(decide.error)}</Alert>}
        {r.status === 'PENDING' && can('customers.write') && (
          <SRow>
            <Input
              label="Napomena (proveren identitet, razlog)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button
              variant="danger-soft"
              onClick={() => decide.mutate('complete')}
              loading={decide.isPending && decide.variables === 'complete'}
              disabled={note.trim().length < 3 || r.blockers.length > 0}
            >
              Anonimizuj nalog
            </Button>
            <Button
              variant="ghost"
              onClick={() => decide.mutate('reject')}
              loading={decide.isPending && decide.variables === 'reject'}
              disabled={note.trim().length < 3}
            >
              Odbij
            </Button>
          </SRow>
        )}
      </SStack>
    </Card>
  );
};

/** Account deletion requests (spec §18.1): anonymisation keeps legally required records. */
export const PrivacyQueue = () => {
  const list = useQuery({
    queryKey: KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/privacy-requests')),
  });
  if (list.isPending) return <Skeleton height={200} />;
  if (list.error) return <Alert tone="danger">{errorMessage(list.error)}</Alert>;
  return (
    <SStack>
      <Alert tone="info">
        Anonimizacija briše ime, kontakt, adrese, alergene i podešavanja i odjavljuje sve sesije.
        Porudžbine, plaćanja, fiskalni računi i zapisi o bezbednosti hrane ostaju (zakonski rokovi
        čuvanja — potvrđuje advokat).
      </Alert>
      {list.data.length === 0 && <SMuted>Nema zahteva.</SMuted>}
      <SStack as="ul" $gap={3}>
        {list.data.map((r) => (
          <RequestCard key={`${r.id}-${r.status}`} r={r} />
        ))}
      </SStack>
    </SStack>
  );
};
