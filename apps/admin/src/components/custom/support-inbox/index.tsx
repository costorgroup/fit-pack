'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Card,
  Icon,
  Input,
  SegmentedControl,
  Skeleton,
  Table,
} from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import type { Route } from 'next';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { errorMessage } from '@/lib/catalog';
import { SMuted, SRowLink, SStack } from '../catalog-layout';
import { SDot, SFilters, SSubject } from './styles';

export const SUPPORT_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Otvoreno',
  WAITING_CUSTOMER: 'Čeka kupca',
  RESOLVED: 'Rešeno',
};
export const supportTone = (status: string) =>
  status === 'OPEN' ? 'warning' : status === 'RESOLVED' ? 'success' : 'neutral';
export const SUPPORT_KEYS = {
  list: (filters: object) => ['admin', 'support', 'threads', filters] as const,
  thread: (id: string) => ['admin', 'support', 'thread', id] as const,
  summary: ['admin', 'support', 'summary'] as const,
};

type TStatus = 'ACTIVE' | 'OPEN' | 'WAITING_CUSTOMER' | 'RESOLVED' | 'ALL';
type TWho = 'all' | 'mine' | 'unassigned';

/**
 * Admin › Podrška (ADR 032): e-mails to podrska@ and messages from the customer app in one list.
 * Unanswered conversations come first.
 */
export const SupportInbox = () => {
  const [status, setStatus] = useState<TStatus>('ACTIVE');
  const [who, setWho] = useState<TWho>('all');
  const [q, setQ] = useState('');
  // Debounced: one request after typing stops, not one per key.
  const search = useDebouncedValue(q.trim());
  const filters = { status, who, q: search };
  const threads = useQuery({
    queryKey: SUPPORT_KEYS.list(filters),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/support/threads', {
          params: {
            query: {
              status,
              ...(who !== 'all' ? { who } : {}),
              ...(filters.q ? { q: filters.q } : {}),
            },
          },
        }),
      ),
    refetchInterval: 30_000,
  });

  return (
    <SStack $gap={4}>
      <SFilters>
        <SegmentedControl<TStatus>
          legend="Stanje"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'ACTIVE', label: 'Aktivne' },
            { value: 'OPEN', label: 'Otvorene' },
            { value: 'WAITING_CUSTOMER', label: 'Čekaju kupca' },
            { value: 'RESOLVED', label: 'Rešene' },
            { value: 'ALL', label: 'Sve' },
          ]}
        />
        <SegmentedControl<TWho>
          legend="Dodeljeno"
          value={who}
          onChange={setWho}
          options={[
            { value: 'all', label: 'Svi' },
            { value: 'mine', label: 'Moje' },
            { value: 'unassigned', label: 'Nedodeljene' },
          ]}
        />
        <Input
          label="Pretraga"
          type="search"
          startAdornment={<Icon name="search" />}
          placeholder="Naslov, e-pošta ili S-1042"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </SFilters>
      {threads.error && <Alert tone="danger">{errorMessage(threads.error)}</Alert>}
      {threads.isPending ? (
        <Skeleton height={240} />
      ) : threads.data?.length === 0 ? (
        <Card padding="lg">
          <SMuted>Nema prepiski za ovaj izbor.</SMuted>
        </Card>
      ) : (
        <Table caption="Prepiske sa kupcima">
          <thead>
            <tr>
              <th scope="col">Broj</th>
              <th scope="col">Naslov</th>
              <th scope="col">Od</th>
              <th scope="col">Stanje</th>
              <th scope="col">Dodeljeno</th>
              <th scope="col">Poslednja poruka</th>
            </tr>
          </thead>
          <tbody>
            {threads.data?.map((t) => (
              <tr key={t.id}>
                <td>
                  <SRowLink href={`/support/${t.id}` as Route}>
                    {t.unanswered && <SDot aria-label="Bez odgovora" />}S-{t.number}
                  </SRowLink>
                </td>
                <td>
                  <SSubject>
                    <strong>{t.subject}</strong>
                    <span>{t.preview}</span>
                  </SSubject>
                </td>
                <td>
                  {t.customer?.name ?? t.contactName ?? t.contactEmail}
                  <br />
                  <SMuted>
                    {t.channel === 'EMAIL'
                      ? 'e-pošta'
                      : t.channel === 'WEB'
                        ? 'sajt'
                        : 'aplikacija'}
                    {!t.customer && ' · nepoznat pošiljalac'}
                  </SMuted>
                </td>
                <td>
                  <Badge tone={supportTone(t.status)}>
                    {SUPPORT_STATUS_LABELS[t.status] ?? t.status}
                  </Badge>
                </td>
                <td>{t.assignedTo?.name ?? <SMuted>—</SMuted>}</td>
                <td>{formatInstant(t.lastMessageAt)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </SStack>
  );
};
