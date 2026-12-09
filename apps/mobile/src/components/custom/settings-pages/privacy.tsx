import { unwrap } from '@fitpack/api-client';
import { Alert, Button, Textarea } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ConfirmDialog } from '../confirm-dialog';
import { SettingsCard, SettingsNote, SettingsRow, SettingsSection } from '../settings-list';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

const REQUESTS = ['me', 'privacy-requests'] as const;
const STATUS: Record<string, string> = {
  PENDING: 'Na čekanju',
  COMPLETED: 'Obrađeno',
  REJECTED: 'Odbijeno',
};

export const PrivacyPage = () => {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const [confirming, setConfirming] = useState(false);
  const requests = useQuery({
    queryKey: REQUESTS,
    queryFn: () => unwrap(api.GET('/v1/me/privacy-requests')),
  });
  const request = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/deletion-request', { body: { message: message.trim() || undefined } }),
      ),
    onSuccess: () => {
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: REQUESTS });
    },
  });
  const pending = requests.data?.find((r) => r.status === 'PENDING');
  return (
    <>
      <SettingsSection title="Vaši podaci">
        <SettingsCard>
          <SettingsRow
            icon="box"
            label="Preuzmi moje podatke"
            detail="Nalog, adrese, alergeni, ciljevi, porudžbine i dostave, u jednoj datoteci. Preuzimanje je u veb aplikaciji (Profil → Privatnost)."
          />
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title="Brisanje naloga">
        {request.isError ? <Alert tone="danger" message={errorMessage(request.error)} /> : null}
        {pending ? (
          <Alert tone="info" message="Zahtev za brisanje je poslat. Javićemo vam se e-poštom." />
        ) : (
          <>
            <Textarea
              label="Poruka (opciono)"
              value={message}
              onChangeText={setMessage}
              maxLength={500}
            />
            <Button
              label="Zatraži brisanje naloga"
              variant="danger-soft"
              fullWidth
              onPress={() => setConfirming(true)}
            />
          </>
        )}
        {requests.data?.length ? (
          <SettingsCard>
            {requests.data.map((r) => (
              <SettingsRow
                key={r.id}
                icon="trash"
                label={`Zahtev od ${new Date(r.createdAt).toLocaleDateString('sr-Latn-RS')}`}
                value={STATUS[r.status] ?? r.status}
                detail={r.decisionNote ?? undefined}
              />
            ))}
          </SettingsCard>
        ) : null}
        <SettingsNote>
          Podatke o porudžbinama i plaćanjima čuvamo koliko zakon nalaže; ostalo brišemo.
        </SettingsNote>
      </SettingsSection>
      <ConfirmDialog
        open={confirming}
        title="Obrisati nalog?"
        description="Šaljemo zahtev za brisanje. Aktivan plan se prvo završava ili otkazuje."
        confirmLabel="Pošalji zahtev"
        danger
        loading={request.isPending}
        onConfirm={() => request.mutate()}
        onClose={() => setConfirming(false)}
      />
    </>
  );
};
