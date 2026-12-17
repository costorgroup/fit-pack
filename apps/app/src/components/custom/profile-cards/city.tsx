'use client';

import { unwrap } from '@fitpack/api-client';
import { formatLocalDate } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  Modal,
  RadioGroup,
  Select,
  Skeleton,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { SActions, SCardTitle, SHint, SStack } from './styles';

const KEY = ['me', 'city'] as const;

/**
 * Grad dostave (ADR 034): the customer's city. Before the first order it is chosen in the
 * onboarding; afterwards a move is a request that staff approve.
 */
export const CityCard = () => {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: KEY, queryFn: () => unwrap(api.GET('/v1/me/city')) });
  const [open, setOpen] = useState(false);
  const [toCityId, setToCityId] = useState('');
  const [timing, setTiming] = useState<'ASAP' | 'AFTER_PLAN'>('AFTER_PLAN');
  const [note, setNote] = useState('');
  const saved = (data: NonNullable<typeof me.data>) => queryClient.setQueryData(KEY, data);
  const ask = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/city-change-requests', {
          body: { toCityId, timing, ...(note.trim() ? { note: note.trim() } : {}) },
        }),
      ),
    onSuccess: (data) => {
      saved(data);
      setOpen(false);
    },
  });
  const withdraw = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/v1/me/city-change-requests/{id}/withdraw', { params: { path: { id } } })),
    onSuccess: saved,
  });
  if (me.isPending) return <Skeleton height={140} />;
  if (!me.data) return <Alert tone="danger">{apiErrorText(me.error)}</Alert>;
  const { city, openRequest, cities } = me.data;
  const others = cities.filter((c) => c.id !== city?.id);

  return (
    <Card as="section" aria-labelledby="city-title">
      <SStack>
        <SCardTitle id="city-title">Grad dostave</SCardTitle>
        <SHint>
          {city ? `Dostavljamo vam u gradu ${city.name}.` : 'Grad birate na početku podešavanja.'}{' '}
          Adresa dostave mora biti u ovom gradu.
        </SHint>
        {openRequest && (
          <Alert
            tone={openRequest.status === 'SCHEDULED' ? 'success' : 'info'}
            title={
              openRequest.status === 'SCHEDULED'
                ? `Od ${formatLocalDate(openRequest.applyOn!)} dostavljamo u gradu ${openRequest.toCity.name}`
                : `Zahtev za prelazak u ${openRequest.toCity.name} čeka odobrenje`
            }
            action={
              openRequest.status === 'PENDING' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => withdraw.mutate(openRequest.id)}
                  loading={withdraw.isPending}
                >
                  Povuci zahtev
                </Button>
              ) : undefined
            }
          >
            {openRequest.status === 'SCHEDULED'
              ? 'Do tada se paket dostavlja kao i do sada.'
              : openRequest.timing === 'ASAP'
                ? 'Tražili ste prelazak što pre.'
                : 'Tražili ste prelazak posle kraja paketa.'}
          </Alert>
        )}
        {withdraw.error && <Alert tone="danger">{apiErrorText(withdraw.error)}</Alert>}
        {!openRequest && city && others.length > 0 && (
          <SActions>
            <Button
              variant="secondary"
              onClick={() => {
                setToCityId(others[0]!.id);
                ask.reset();
                setOpen(true);
              }}
            >
              Zatraži promenu grada
            </Button>
          </SActions>
        )}
        {!city && others.length === 0 && <Badge tone="neutral">Još nema drugih gradova</Badge>}
      </SStack>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Promena grada"
        description="Zahtev pregleda podrška i javlja vam se u obaveštenjima."
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Otkaži
            </Button>
            <Button onClick={() => ask.mutate()} loading={ask.isPending} disabled={!toCityId}>
              Pošalji zahtev
            </Button>
          </>
        }
      >
        {ask.error && <Alert tone="danger">{apiErrorText(ask.error)}</Alert>}
        <Select
          label="Novi grad"
          value={toCityId}
          onChange={(e) => setToCityId(e.target.value)}
          options={others.map((c) => ({ value: c.id, label: c.name }))}
        />
        <RadioGroup
          legend="Od kada"
          name="timing"
          value={timing}
          onChange={(v) => setTiming(v as 'ASAP' | 'AFTER_PLAN')}
          options={[
            {
              value: 'AFTER_PLAN',
              label: 'Posle kraja paketa',
              description: 'Paket se dostavlja do kraja na sadašnju adresu.',
            },
            {
              value: 'ASAP',
              label: 'Što pre',
              description:
                'Dani koji se još mogu menjati se otkazuju i vraćamo novac ili dajemo kredit; već pripremljeni obroci stižu na sadašnju adresu.',
            },
          ]}
        />
        <Textarea
          label="Napomena (nije obavezno)"
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />
      </Modal>
    </Card>
  );
};
