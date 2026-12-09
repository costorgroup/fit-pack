'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Button } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { SFrame, SItem, SLayout, SList } from './styles';

/** Development only: messages captured by the development email adapter (ADR 004). */
export const DevMailbox = () => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const messages = useQuery({
    queryKey: ['dev-mailbox'],
    queryFn: () => unwrap(api.GET('/v1/dev/mailbox', { params: { query: {} } })),
    refetchInterval: 5_000,
  });
  if (messages.isError)
    return <Alert tone="warning">Razvojno sanduče nije dostupno u ovom okruženju.</Alert>;
  const selected = messages.data?.find((m) => m.id === selectedId) ?? messages.data?.[0];
  return (
    <SLayout>
      <div>
        <Alert tone="warning">Samo za razvoj: poruke se ne šalju stvarnim primaocima.</Alert>
        <SList aria-label="Poruke" style={{ marginTop: 12 }}>
          {messages.data?.map((m) => (
            <li key={m.id}>
              <SItem
                type="button"
                $active={m.id === selected?.id}
                onClick={() => setSelectedId(m.id)}
              >
                <strong>{m.subject}</strong>
                {m.to} ·{' '}
                {new Date(m.createdAt).toLocaleTimeString('sr-Latn-RS', {
                  timeZone: 'Europe/Belgrade',
                })}
              </SItem>
            </li>
          ))}
          {messages.data?.length === 0 && <li>Još nema poruka.</li>}
        </SList>
        <Button variant="ghost" onClick={() => messages.refetch()}>
          Osveži
        </Button>
      </div>
      {selected?.html && (
        <SFrame
          title={selected.subject}
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          srcDoc={selected.html}
        />
      )}
    </SLayout>
  );
};
