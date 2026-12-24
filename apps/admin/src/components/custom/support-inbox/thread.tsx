'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  SegmentedControl,
  Select,
  Skeleton,
  Textarea,
} from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { SMuted, SRow, SRowLink, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { SUPPORT_KEYS, SUPPORT_STATUS_LABELS, supportTone } from '.';
import { SMessage, SThreadLayout, STimeline } from './styles';

type TMode = 'reply' | 'note';
const errorText = (e: unknown) => [errorMessage(e), ...errorLines(e)].join(' ');

/** One conversation: timeline, answer or internal note, status, assignment, the customer. */
export const SupportThread = ({ id }: { id: string }) => {
  const queryClient = useQueryClient();
  const key = SUPPORT_KEYS.thread(id);
  const thread = useQuery({
    queryKey: key,
    queryFn: () => unwrap(api.GET('/v1/admin/support/threads/{id}', { params: { path: { id } } })),
    refetchInterval: 30_000,
  });
  const assignees = useQuery({
    queryKey: ['admin', 'support', 'assignees'],
    queryFn: () => unwrap(api.GET('/v1/admin/support/assignees')),
  });
  const [mode, setMode] = useState<TMode>('reply');
  const [text, setText] = useState('');
  const saved = (data: NonNullable<typeof thread.data>) => {
    queryClient.setQueryData(key, data);
    void queryClient.invalidateQueries({ queryKey: ['admin', 'support', 'threads'] });
  };
  const send = useMutation({
    mutationFn: () =>
      unwrap(
        mode === 'reply'
          ? api.POST('/v1/admin/support/threads/{id}/reply', {
              params: { path: { id } },
              body: { text },
            })
          : api.POST('/v1/admin/support/threads/{id}/notes', {
              params: { path: { id } },
              body: { text },
            }),
      ),
    onSuccess: (data) => {
      setText('');
      saved(data);
    },
  });
  const update = useMutation({
    mutationFn: (body: {
      status?: 'OPEN' | 'WAITING_CUSTOMER' | 'RESOLVED';
      assignedToId?: string;
      unassign?: boolean;
    }) => unwrap(api.PATCH('/v1/admin/support/threads/{id}', { params: { path: { id } }, body })),
    onSuccess: saved,
  });

  if (thread.isPending) return <Skeleton height={400} />;
  if (thread.error || !thread.data) return <Alert tone="danger">{errorText(thread.error)}</Alert>;
  const t = thread.data;
  const customer = t.customerDetails;

  return (
    <SThreadLayout>
      <SStack $gap={4}>
        <Card as="section" padding="lg" aria-labelledby="thread-title">
          <SStack $gap={3}>
            <SSectionHeader>
              <div>
                <SSectionTitle id="thread-title">
                  S-{t.number} · {t.subject}
                </SSectionTitle>
                <p>
                  {t.channel === 'EMAIL'
                    ? 'E-pošta'
                    : t.channel === 'WEB'
                      ? 'Sa sajta'
                      : 'Iz aplikacije'}{' '}
                  · {t.contactEmail}
                </p>
              </div>
              <Badge tone={supportTone(t.status)}>{SUPPORT_STATUS_LABELS[t.status]}</Badge>
            </SSectionHeader>
            <SRow>
              <Select
                label="Dodeljeno"
                value={t.assignedTo?.id ?? ''}
                placeholder="Niko"
                onChange={(e) =>
                  update.mutate(
                    e.target.value ? { assignedToId: e.target.value } : { unassign: true },
                  )
                }
                options={(assignees.data ?? []).map((a) => ({ value: a.id, label: a.name }))}
              />
              {t.status !== 'RESOLVED' ? (
                <Button variant="secondary" onClick={() => update.mutate({ status: 'RESOLVED' })}>
                  Označi kao rešeno
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => update.mutate({ status: 'OPEN' })}>
                  Ponovo otvori
                </Button>
              )}
            </SRow>
            {update.error && <Alert tone="danger">{errorText(update.error)}</Alert>}
          </SStack>
        </Card>

        <STimeline aria-label="Poruke">
          {t.messages.map((m) => (
            <SMessage key={m.id} $kind={m.kind}>
              <header>
                <strong>
                  {m.kind === 'INBOUND'
                    ? (customer?.name ?? t.contactName ?? m.fromEmail ?? 'Kupac')
                    : m.kind === 'NOTE'
                      ? `Interna napomena · ${m.authorName ?? ''}`
                      : `Odgovor · ${m.authorName ?? 'Podrška'}`}
                </strong>
                <span>{formatInstant(m.createdAt)}</span>
              </header>
              <p>{m.text}</p>
              {m.attachments.length > 0 && (
                <SMuted>
                  Prilozi (nisu sačuvani, tražite ih ponovo ako trebaju): {m.attachments.join(', ')}
                </SMuted>
              )}
              {m.fullText && (
                <details>
                  <summary>Cela poruka sa citatima</summary>
                  <p>{m.fullText}</p>
                </details>
              )}
            </SMessage>
          ))}
        </STimeline>

        <Card as="section" padding="lg" aria-label="Nova poruka">
          <SStack $gap={3}>
            <SegmentedControl<TMode>
              legend="Vrsta poruke"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'reply', label: 'Odgovor kupcu' },
                { value: 'note', label: 'Interna napomena' },
              ]}
            />
            <Textarea
              label={mode === 'reply' ? 'Odgovor' : 'Napomena (vide je samo zaposleni)'}
              value={text}
              rows={6}
              maxLength={10_000}
              onChange={(e) => setText(e.target.value)}
              hint={
                mode === 'reply'
                  ? `Stiže kupcu e-poštom sa podrska@ adrese${customer ? ' i u aplikaciji' : ''}; odgovor na nju nastavlja ovu prepisku.`
                  : undefined
              }
            />
            {send.error && <Alert tone="danger">{errorText(send.error)}</Alert>}
            <SRow>
              <Button
                onClick={() => send.mutate()}
                loading={send.isPending}
                disabled={!text.trim()}
              >
                {mode === 'reply' ? 'Pošalji odgovor' : 'Sačuvaj napomenu'}
              </Button>
            </SRow>
          </SStack>
        </Card>
      </SStack>

      <Card as="section" padding="lg" aria-labelledby="customer-title">
        <SStack $gap={3}>
          <SSectionTitle id="customer-title">Kupac</SSectionTitle>
          {customer ? (
            <>
              <div>
                <strong>{customer.name}</strong>
                <br />
                <SMuted>{customer.email}</SMuted>
                {customer.phone && (
                  <>
                    <br />
                    <SMuted>{customer.phone}</SMuted>
                  </>
                )}
              </div>
              <SStack $gap={3}>
                <strong>Poslednje porudžbine</strong>
                {customer.orders.length === 0 && <SMuted>Nema porudžbina.</SMuted>}
                {customer.orders.map((o) => (
                  <div key={o.id}>
                    <SRowLink href={`/orders/${o.id}` as Route}>{o.number}</SRowLink>
                    <br />
                    <SMuted>
                      {formatInstant(o.createdAt)} · {formatRsd(o.totalAmount)} · {o.status}
                    </SMuted>
                  </div>
                ))}
              </SStack>
            </>
          ) : (
            <SMuted>
              Pošiljalac nije kupac sa nalogom ({t.contactEmail}). Odgovor stiže samo e-poštom.
            </SMuted>
          )}
        </SStack>
      </Card>
    </SThreadLayout>
  );
};
