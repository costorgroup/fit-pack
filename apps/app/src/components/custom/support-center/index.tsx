'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Badge, Button, Input, Modal, Skeleton, Textarea } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { SBubble, SConversation, SHeader, SList, SPage, SThreadLink } from './styles';

const KEY = ['me', 'support'] as const;
const STATUS: Record<string, string> = {
  OPEN: 'Čeka odgovor podrške',
  WAITING_CUSTOMER: 'Odgovoreno',
  RESOLVED: 'Rešeno',
};

/** Podrška for customers (ADR 032): their conversations and a new message. */
export const SupportCenter = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const threads = useQuery({
    queryKey: KEY,
    queryFn: () => unwrap(api.GET('/v1/me/support/threads')),
  });
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/me/support/threads', { body: { subject, text } })),
    onSuccess: (t) => {
      void queryClient.invalidateQueries({ queryKey: KEY });
      setOpen(false);
      router.push(`/support/${t.id}` as Route);
    },
  });

  return (
    <SPage>
      <SHeader>
        <div>
          <h1>Podrška</h1>
          <p>
            Pišite nam o dostavi, obrocima, plaćanju ili nalogu. Odgovaramo ovde i e-poštom; možete
            pisati i na contact@fitpack.rs.
          </p>
        </div>
        <Button
          onClick={() => {
            create.reset();
            setOpen(true);
          }}
        >
          Nova poruka
        </Button>
      </SHeader>
      {threads.isPending && <Skeleton height={160} />}
      {threads.error && <Alert tone="danger">{apiErrorText(threads.error)}</Alert>}
      {threads.data?.length === 0 && (
        <Alert tone="info">Još niste pisali podršci. Tu smo kad god zatreba.</Alert>
      )}
      <SList>
        {threads.data?.map((t) => (
          <li key={t.id}>
            <SThreadLink href={`/support/${t.id}` as Route}>
              <span>
                <strong>{t.subject}</strong>
                <small>
                  S-{t.number} · {formatInstant(t.lastMessageAt)}
                </small>
              </span>
              <Badge tone={t.answered ? 'success' : t.status === 'RESOLVED' ? 'neutral' : 'info'}>
                {t.answered ? 'Novi odgovor' : (STATUS[t.status] ?? t.status)}
              </Badge>
            </SThreadLink>
          </li>
        ))}
      </SList>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Nova poruka podršci"
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Otkaži
            </Button>
            <Button
              onClick={() => create.mutate()}
              loading={create.isPending}
              disabled={subject.trim().length < 3 || !text.trim()}
            >
              Pošalji
            </Button>
          </>
        }
      >
        {create.error && <Alert tone="danger">{apiErrorText(create.error)}</Alert>}
        <Input
          label="Naslov"
          value={subject}
          maxLength={200}
          onChange={(e) => setSubject(e.target.value)}
          data-autofocus
        />
        <Textarea
          label="Poruka"
          rows={6}
          maxLength={10_000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Modal>
    </SPage>
  );
};

/** One conversation with support, with a reply box. */
export const SupportConversation = ({ id }: { id: string }) => {
  const queryClient = useQueryClient();
  const key = [...KEY, id];
  const thread = useQuery({
    queryKey: key,
    queryFn: () => unwrap(api.GET('/v1/me/support/threads/{id}', { params: { path: { id } } })),
    refetchInterval: 30_000,
  });
  const [text, setText] = useState('');
  const reply = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/support/threads/{id}/messages', {
          params: { path: { id } },
          body: { text },
        }),
      ),
    onSuccess: (t) => {
      setText('');
      queryClient.setQueryData(key, t);
      void queryClient.invalidateQueries({ queryKey: KEY, exact: true });
    },
  });
  if (thread.isPending) return <Skeleton height={300} />;
  if (thread.error || !thread.data) {
    return <Alert tone="danger">{apiErrorText(thread.error)}</Alert>;
  }
  const t = thread.data;
  return (
    <SPage>
      <SHeader>
        <div>
          <h1>{t.subject}</h1>
          <p>
            S-{t.number} · {STATUS[t.status] ?? t.status}
          </p>
        </div>
      </SHeader>
      <SConversation aria-label="Poruke">
        {t.messages.map((m) => (
          <SBubble key={m.id} $fromUs={m.fromUs}>
            <p>{m.text}</p>
            <small>
              {m.fromUs ? 'FitPack podrška' : 'Vi'} · {formatInstant(m.createdAt)}
              {m.attachments.length > 0 && ` · prilozi: ${m.attachments.join(', ')}`}
            </small>
          </SBubble>
        ))}
      </SConversation>
      <Textarea
        label="Vaš odgovor"
        rows={4}
        maxLength={10_000}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {reply.error && <Alert tone="danger">{apiErrorText(reply.error)}</Alert>}
      <Button onClick={() => reply.mutate()} loading={reply.isPending} disabled={!text.trim()}>
        Pošalji
      </Button>
    </SPage>
  );
};
