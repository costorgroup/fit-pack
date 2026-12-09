import { unwrap } from '@fitpack/api-client';
import { Alert, Button, PasswordInput } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ConfirmDialog } from '../confirm-dialog';
import { SettingsCard, SettingsNote, SettingsRow, SettingsSection } from '../settings-list';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';

const SESSIONS = ['me', 'sessions'] as const;
const CLIENT: Record<string, string> = { MOBILE: 'Telefon', WEB: 'Veb', ADMIN: 'Administracija' };
const when = (iso: string) =>
  new Date(iso).toLocaleString('sr-Latn-RS', {
    timeZone: 'Europe/Belgrade',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

export const SecurityPage = () => {
  const auth = useAuth();
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmAll, setConfirmAll] = useState(false);
  const sessions = useQuery({
    queryKey: SESSIONS,
    queryFn: () => unwrap(api.GET('/v1/me/sessions')),
  });
  const change = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/auth/change-password', {
          body: { currentPassword: current, newPassword: next },
        }),
      ),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      void queryClient.invalidateQueries({ queryKey: SESSIONS });
    },
  });
  const revoke = useMutation({
    mutationFn: (sessionId: string) =>
      unwrap(api.DELETE('/v1/me/sessions/{sessionId}', { params: { path: { sessionId } } })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: SESSIONS }),
  });
  const logoutAll = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/auth/logout-all')),
    onSettled: () => void auth.signOut(),
  });

  return (
    <>
      <SettingsSection title="Lozinka">
        {change.isSuccess ? (
          <Alert tone="success" message="Lozinka je promenjena. Ostali uređaji su odjavljeni." />
        ) : null}
        {change.isError ? <Alert tone="danger" message={errorMessage(change.error)} /> : null}
        <PasswordInput
          label="Trenutna lozinka"
          value={current}
          onChangeText={setCurrent}
          autoComplete="current-password"
        />
        <PasswordInput
          label="Nova lozinka"
          value={next}
          onChangeText={setNext}
          autoComplete="new-password"
          hint="Najmanje 10 karaktera. Preporučujemo frazu od više reči."
        />
        <Button
          label="Promeni lozinku"
          fullWidth
          loading={change.isPending}
          disabled={!current || next.length < 10}
          onPress={() => change.mutate()}
        />
      </SettingsSection>
      <SettingsSection title="Prijavljeni uređaji">
        {revoke.isError ? <Alert tone="danger" message={errorMessage(revoke.error)} /> : null}
        <SettingsCard>
          {(sessions.data ?? []).map((s) => (
            <SettingsRow
              key={s.id}
              icon={s.clientType === 'MOBILE' ? 'phone' : 'monitor'}
              label={`${CLIENT[s.clientType] ?? s.clientType}${s.current ? ' · ovaj uređaj' : ''}`}
              detail={`Poslednja upotreba ${when(s.lastUsedAt)}`}
              trailing={
                s.current ? null : (
                  <Button
                    label="Odjavi"
                    size="sm"
                    variant="ghost"
                    loading={revoke.isPending && revoke.variables === s.id}
                    onPress={() => revoke.mutate(s.id)}
                  />
                )
              }
            />
          ))}
        </SettingsCard>
        <SettingsNote>Ne prepoznajete uređaj? Odjavite ga i promenite lozinku.</SettingsNote>
      </SettingsSection>
      <SettingsCard>
        <SettingsRow
          icon="logout"
          label="Odjavi se sa svih uređaja"
          danger
          onPress={() => setConfirmAll(true)}
        />
      </SettingsCard>
      <ConfirmDialog
        open={confirmAll}
        title="Odjaviti sve uređaje?"
        description="Prekidamo sve prijave, i na ovom telefonu. Ponovo se prijavljujete lozinkom."
        confirmLabel="Odjavi sve"
        danger
        loading={logoutAll.isPending}
        onConfirm={() => logoutAll.mutate()}
        onClose={() => setConfirmAll(false)}
      />
    </>
  );
};
