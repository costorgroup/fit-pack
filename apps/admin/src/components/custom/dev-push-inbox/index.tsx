'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { SList, SNotice } from './styles';

const STATUS: Record<string, { label: string; tone: 'neutral' | 'success' | 'danger' }> = {
  PENDING: { label: 'U redu za slanje', tone: 'neutral' },
  SENT: { label: 'Zabeleženo', tone: 'success' },
  FAILED: { label: 'Nije poslato', tone: 'danger' },
};

/** Development only: push messages recorded by the development push adapter (ADR 021). */
export const DevPushInbox = () => {
  const messages = useQuery({
    queryKey: ['dev-push-inbox'],
    queryFn: () => unwrap(api.GET('/v1/dev/push-inbox', { params: { query: {} } })),
    refetchInterval: 5_000,
  });
  if (messages.isError)
    return <Alert tone="warning">Razvojna obaveštenja nisu dostupna u ovom okruženju.</Alert>;
  return (
    <div>
      <Alert tone="warning">
        Samo za razvoj: obaveštenja se ne šalju na telefone, ovde se samo beleže.
      </Alert>
      <SList aria-label="Obaveštenja">
        {messages.data?.map((m) => {
          const status = STATUS[m.status] ?? STATUS.PENDING!;
          return (
            <SNotice key={m.id}>
              <i aria-hidden="true" />
              <div>
                <strong>{m.title}</strong>
                <p>{m.body}</p>
                <small>
                  {m.to} · {m.platform === 'IOS' ? 'iPhone' : 'Android'} ·{' '}
                  {new Date(m.createdAt).toLocaleString('sr-Latn-RS', {
                    timeZone: 'Europe/Belgrade',
                  })}{' '}
                  · otvara {String(m.data?.href ?? '/')}
                </small>{' '}
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
            </SNotice>
          );
        })}
        {messages.data?.length === 0 && <li>Još nema obaveštenja.</li>}
      </SList>
      <Button variant="ghost" onClick={() => messages.refetch()}>
        Osveži
      </Button>
    </div>
  );
};
