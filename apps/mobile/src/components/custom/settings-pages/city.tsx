import { unwrap } from '@fitpack/api-client';
import { formatLocalDate } from '@fitpack/contracts';
import { Alert, Button, RadioGroup, Select, Textarea } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { SettingsCard, SettingsNote, SettingsRow, SettingsSection } from '../settings-list';

const KEY = ['me', 'city'] as const;

/** Grad dostave on the phone (ADR 034): the city, and a request to move. */
export const CitySection = () => {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: KEY, queryFn: () => unwrap(api.GET('/v1/me/city')) });
  const [asking, setAsking] = useState(false);
  const [toCityId, setToCityId] = useState<string | null>(null);
  const [timing, setTiming] = useState<'ASAP' | 'AFTER_PLAN'>('AFTER_PLAN');
  const [note, setNote] = useState('');
  const saved = (data: NonNullable<typeof me.data>) => queryClient.setQueryData(KEY, data);
  const ask = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/city-change-requests', {
          body: { toCityId: toCityId!, timing, ...(note.trim() ? { note: note.trim() } : {}) },
        }),
      ),
    onSuccess: (data) => {
      saved(data);
      setAsking(false);
    },
  });
  const withdraw = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/v1/me/city-change-requests/{id}/withdraw', { params: { path: { id } } })),
    onSuccess: saved,
  });
  if (!me.data) return null;
  const { city, openRequest, cities } = me.data;
  const others = cities.filter((c) => c.id !== city?.id);

  return (
    <SettingsSection title="Grad dostave">
      <SettingsCard>
        <SettingsRow
          icon="mapPin"
          label={city?.name ?? 'Nije izabran'}
          detail="Adresa mora biti u ovom gradu."
        />
      </SettingsCard>
      {openRequest ? (
        <Alert
          tone={openRequest.status === 'SCHEDULED' ? 'success' : 'info'}
          title={
            openRequest.status === 'SCHEDULED'
              ? `Od ${formatLocalDate(openRequest.applyOn!)} dostavljamo u gradu ${openRequest.toCity.name}`
              : `Zahtev za prelazak u ${openRequest.toCity.name} čeka odobrenje`
          }
          message={
            openRequest.status === 'SCHEDULED'
              ? 'Do tada se paket dostavlja kao i do sada.'
              : openRequest.timing === 'ASAP'
                ? 'Tražili ste prelazak što pre.'
                : 'Tražili ste prelazak posle kraja paketa.'
          }
          action={
            openRequest.status === 'PENDING' ? (
              <Button
                label="Povuci zahtev"
                variant="secondary"
                onPress={() => withdraw.mutate(openRequest.id)}
                loading={withdraw.isPending}
              />
            ) : undefined
          }
        />
      ) : null}
      {!openRequest && city && others.length > 0 && !asking ? (
        <Button
          label="Zatraži promenu grada"
          variant="secondary"
          onPress={() => {
            setToCityId(others[0]!.id);
            ask.reset();
            setAsking(true);
          }}
        />
      ) : null}
      {asking ? (
        <>
          <Select
            label="Novi grad"
            value={toCityId}
            onChange={setToCityId}
            options={others.map((c) => ({ value: c.id, label: c.name }))}
          />
          <RadioGroup
            legend="Od kada"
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
                  'Dani koji se još mogu menjati se otkazuju (povraćaj ili kredit); već pripremljeni obroci stižu na sadašnju adresu.',
              },
            ]}
          />
          <Textarea
            label="Napomena (nije obavezno)"
            value={note}
            onChangeText={setNote}
            maxLength={500}
          />
          {ask.error ? <Alert tone="danger" message={errorMessage(ask.error)} /> : null}
          <Button label="Pošalji zahtev" onPress={() => ask.mutate()} loading={ask.isPending} />
          <Button label="Otkaži" variant="ghost" onPress={() => setAsking(false)} />
        </>
      ) : null}
      {withdraw.error ? <Alert tone="danger" message={errorMessage(withdraw.error)} /> : null}
      <SettingsNote>Zahtev pregleda podrška i javlja vam se u obaveštenjima.</SettingsNote>
    </SettingsSection>
  );
};
