import { unwrap } from '@fitpack/api-client';
import { Alert, Button, Input } from '@fitpack/ui-native';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { SettingsCard, SettingsNote, SettingsRow, SettingsSection } from '../settings-list';
import { CitySection } from './city';

/** Name and phone (same `PATCH /v1/me` as the web); e-mail with its confirmation state. */
export const AccountPage = () => {
  const auth = useAuth();
  if (auth.status !== 'signedIn') return null;
  return <AccountForm />;
};

const AccountForm = () => {
  const auth = useAuth();
  const router = useRouter();
  const me = auth.status === 'signedIn' ? auth.me : null;
  const [name, setName] = useState(me?.displayName ?? '');
  const [phone, setPhone] = useState(me?.phoneE164 ?? '');
  const [sent, setSent] = useState(false);
  const save = useMutation({
    mutationFn: () =>
      unwrap(api.PATCH('/v1/me', { body: { displayName: name.trim(), phone: phone.trim() } })),
    onSuccess: () => void auth.reload(),
  });
  if (!me) return null;
  const changed = name.trim() !== (me.displayName ?? '') || phone.trim() !== (me.phoneE164 ?? '');
  return (
    <>
      <SettingsSection title="E-pošta">
        <SettingsCard>
          <SettingsRow
            icon="bell"
            label={me.email}
            value={me.emailVerified ? 'Potvrđena' : 'Nije potvrđena'}
          />
        </SettingsCard>
        {me.emailVerified ? (
          <SettingsNote>Za promenu adrese e-pošte pišite podršci.</SettingsNote>
        ) : (
          <Button
            label={sent ? 'Poslali smo novi kod' : 'Potvrdi e-poštu'}
            fullWidth
            onPress={() => {
              void api.POST('/v1/auth/resend-verification', { body: { email: me.email } });
              setSent(true);
              router.push({ pathname: '/verify', params: { email: me.email } });
            }}
          />
        )}
      </SettingsSection>
      <SettingsSection title="Podaci">
        {save.isSuccess && !changed ? <Alert tone="success" message="Sačuvano." /> : null}
        {save.isError ? <Alert tone="danger" message={errorMessage(save.error)} /> : null}
        <Input label="Ime" value={name} onChangeText={setName} autoComplete="name" />
        <Input
          label="Telefon"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          placeholder="064 123 4567"
          hint="Za vozača, kad ne može da nađe adresu."
        />
        <Button
          label="Sačuvaj"
          fullWidth
          loading={save.isPending}
          disabled={!changed || !name.trim()}
          onPress={() => save.mutate()}
        />
      </SettingsSection>
      <CitySection />
    </>
  );
};
