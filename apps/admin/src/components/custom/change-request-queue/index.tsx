'use client';

import { type TAdminChangeRequest, unwrap } from '@fitpack/api-client';
import { CHANGE_REQUEST_STATUS_LABELS, formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Select, Skeleton } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { formatDateTime } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SMuted, SRow, SRowLink, SStack } from '../catalog-layout';

const CATEGORY_LABELS: Record<string, string> = {
  MEAL_SELECTION: 'Drugi obrok',
  SKIP_DAY: 'Pauza dana',
  DELIVERY_WINDOW: 'Termin dostave',
  ADDRESS: 'Adresa',
  SAFETY_REVIEW: 'Bezbednost (alergeni)',
  OTHER: 'Ostalo',
};

const Request = ({ r, canDecide }: { r: TAdminChangeRequest; canDecide: boolean }) => {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const decide = useMutation({
    mutationFn: (decision: 'APPROVE' | 'REJECT') =>
      unwrap(
        api.POST('/v1/admin/change-requests/{id}/decision', {
          params: { path: { id: r.id } },
          body: { decision, reason },
        }),
      ),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'change-requests'] }),
  });
  return (
    <Card as="article" padding="md">
      <SStack $gap={3}>
        <SRow>
          <Badge tone={r.category === 'SAFETY_REVIEW' ? 'danger' : 'info'}>
            {CATEGORY_LABELS[r.category] ?? r.category}
          </Badge>
          <strong>{r.date ? formatLocalDate(r.date) : 'bez dana'}</strong>
          <SRowLink href={`/subscriptions/${r.subscriptionId}` as Route}>
            {r.customerEmail}
          </SRowLink>
          <SMuted>{formatDateTime(r.createdAt)}</SMuted>
          <Badge tone="neutral">{CHANGE_REQUEST_STATUS_LABELS[r.status]}</Badge>
        </SRow>
        {r.message && <p>{r.message}</p>}
        {r.decisionReason && <SMuted>Odluka: {r.decisionReason}</SMuted>}
        {decide.isError && <Alert tone="danger">{errorMessage(decide.error)}</Alert>}
        {canDecide && r.status === 'PENDING_REVIEW' && (
          <SRow>
            <Input
              label="Obrazloženje"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <Button
              onClick={() => decide.mutate('APPROVE')}
              loading={decide.isPending}
              disabled={reason.trim().length < 3}
            >
              Odobri
            </Button>
            <Button
              variant="danger"
              onClick={() => decide.mutate('REJECT')}
              loading={decide.isPending}
              disabled={reason.trim().length < 3}
            >
              Odbij
            </Button>
          </SRow>
        )}
        {r.category === 'SAFETY_REVIEW' && r.status === 'PENDING_REVIEW' && (
          <SMuted>
            Prvo u pretplati izaberite bezbedan obrok ili pauzirajte dan, pa odobrite.
          </SMuted>
        )}
      </SStack>
    </Card>
  );
};

/** Exceptions after cutoff and safety reviews (spec §10.2, Workflow E). */
export const ChangeRequestQueue = () => {
  const can = useCan();
  const [status, setStatus] = useState('PENDING_REVIEW');
  const requests = useQuery({
    queryKey: ['admin', 'change-requests', status],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/change-requests', {
          params: { query: { status: status || undefined } },
        }),
      ),
  });
  return (
    <SStack>
      <Select
        label="Status"
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        options={[
          { value: '', label: 'Svi' },
          ...Object.entries(CHANGE_REQUEST_STATUS_LABELS).map(([value, label]) => ({
            value,
            label,
          })),
        ]}
      />
      {requests.isPending && <Skeleton height={200} />}
      {requests.isError && <Alert tone="danger">{errorMessage(requests.error)}</Alert>}
      {requests.data?.length === 0 && <SMuted>Nema zahteva.</SMuted>}
      {requests.data?.map((r) => (
        <Request key={r.id} r={r} canDecide={can('customers.write')} />
      ))}
    </SStack>
  );
};
