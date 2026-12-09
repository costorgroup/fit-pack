'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Button, Card, Textarea } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { SActions, SCardTitle, SHint, SStack } from './styles';

const REQUESTS = ['me', 'privacy-requests'] as const;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('sr-Latn-RS', {
    timeZone: 'Europe/Belgrade',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

/** Data download and the account deletion request (spec §14.5). */
export const PrivacyCard = () => {
  const queryClient = useQueryClient();
  const requests = useQuery({
    queryKey: REQUESTS,
    queryFn: () => unwrap(api.GET('/v1/me/privacy-requests')),
  });
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const download = useMutation({
    mutationFn: async () => {
      const data = await unwrap(api.GET('/v1/me/data-export'));
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'moji-podaci.json';
      a.click();
      URL.revokeObjectURL(url);
    },
  });
  const deletion = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/me/deletion-request', { body: { message: message || undefined } })),
    onSuccess: () => {
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: REQUESTS });
    },
  });
  const pending = requests.data?.find((r) => r.status === 'PENDING');
  const last = requests.data?.[0];
  return (
    <Card as="section" padding="lg" aria-labelledby="privacy">
      <SStack>
        <SCardTitle id="privacy">Privatnost</SCardTitle>
        <SHint>
          Preuzmite sve podatke koje čuvamo o vama (nalog, adrese, alergeni, porudžbine, obroci,
          dostave).
        </SHint>
        <SActions>
          <Button variant="outline" onClick={() => download.mutate()} loading={download.isPending}>
            Preuzmi moje podatke
          </Button>
        </SActions>
        {download.error && <Alert tone="danger">{apiErrorText(download.error)}</Alert>}
        {pending ? (
          <Alert tone="info" title="Zahtev za brisanje je primljen">
            Poslat {formatDate(pending.createdAt)}. Javićemo vam se kada nalog bude obrisan. Ako
            imate aktivan plan, brisanje sledi posle poslednje dostave.
          </Alert>
        ) : (
          <>
            {last?.status === 'REJECTED' && (
              <Alert tone="warning">Prethodni zahtev je odbijen: {last.decisionNote}</Alert>
            )}
            {confirming ? (
              <SStack>
                <SHint>
                  Brišemo ime, kontakt, adrese, alergene i podešavanja. Računi i zapisi o
                  bezbednosti hrane čuvaju se koliko zakon nalaže, bez vaših ličnih podataka za
                  kontakt.
                </SHint>
                <Textarea
                  label="Poruka (nije obavezno)"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                {deletion.error && <Alert tone="danger">{apiErrorText(deletion.error)}</Alert>}
                <SActions>
                  <Button
                    variant="danger"
                    onClick={() => deletion.mutate()}
                    loading={deletion.isPending}
                  >
                    Pošalji zahtev za brisanje
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirming(false)}>
                    Odustani
                  </Button>
                </SActions>
              </SStack>
            ) : (
              <SActions>
                <Button variant="danger-soft" onClick={() => setConfirming(true)}>
                  Zatraži brisanje naloga
                </Button>
              </SActions>
            )}
          </>
        )}
      </SStack>
    </Card>
  );
};
