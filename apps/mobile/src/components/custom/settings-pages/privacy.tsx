import { unwrap } from '@fitpack/api-client';
import { formatCookieDuration, LEGAL_DOCUMENT_LABELS } from '@fitpack/contracts';
import { useRouter } from 'expo-router';
import { Alert, Button, Textarea } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ConfirmDialog } from '../confirm-dialog';
import {
  SettingsCard,
  SettingsNote,
  SettingsRow,
  SettingsSection,
  SettingsToggleRow,
} from '../settings-list';
import { api } from '@/lib/api';
import { useMobileConsent } from '@/lib/consent';
import { errorMessage } from '@/lib/errors';
import { useActiveLegalDocuments } from '@/lib/legal';

const REQUESTS = ['me', 'privacy-requests'] as const;
const STATUS: Record<string, string> = {
  PENDING: 'Na čekanju',
  COMPLETED: 'Obrađeno',
  REJECTED: 'Odbijeno',
};

/** Legal documents and what the app stores on the phone (ADR 037). */
const LegalAndTracking = () => {
  const router = useRouter();
  const documents = useActiveLegalDocuments();
  const consent = useMobileConsent();
  const [saveError, setSaveError] = useState<string | null>(null);
  const config = consent.data?.config ?? null;
  const optional = config?.categories.filter((c) => !c.required) ?? [];
  const necessary = config?.categories.find((c) => c.required);
  return (
    <>
      <SettingsSection title="Pravni dokumenti">
        <SettingsCard>
          {(['TERMS_AND_CONDITIONS', 'PRIVACY_POLICY', 'COOKIE_POLICY'] as const).map((type) => {
            const doc = documents.data?.find((d) => d.type === type);
            return (
              <SettingsRow
                key={type}
                icon="document"
                label={LEGAL_DOCUMENT_LABELS[type]}
                value={doc ? `v${doc.versionLabel}` : undefined}
                onPress={() => router.push({ pathname: '/legal/[type]', params: { type } })}
              />
            );
          })}
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title="Praćenje i podaci na telefonu">
        {saveError ? <Alert tone="danger" message={saveError} /> : null}
        {optional.length > 0 && config ? (
          <SettingsCard>
            {optional.map((c) => (
              <SettingsToggleRow
                key={c.key}
                icon="target"
                label={c.label}
                detail={c.description}
                value={consent.data?.state.grants[c.key] === true}
                onChange={(on) => {
                  setSaveError(null);
                  const selection = Object.fromEntries(
                    optional.map((o) => [
                      o.key,
                      o.key === c.key ? on : !!consent.data?.state.grants[o.key],
                    ]),
                  );
                  consent
                    .save(config, selection)
                    .catch(() => setSaveError('Izbor nije sačuvan. Pokušajte ponovo.'));
                }}
              />
            ))}
          </SettingsCard>
        ) : (
          <SettingsNote>
            Aplikacija ne koristi praćenje, analitiku ni reklamne SDK-ove, pa nema šta da se
            uključi. Na telefonu čuvamo samo ono bez čega aplikacija ne radi:
          </SettingsNote>
        )}
        {necessary?.definitions.length ? (
          <SettingsCard>
            {necessary.definitions.map((d) => (
              <SettingsRow
                key={d.id}
                icon="lock"
                label={d.label}
                detail={`${d.purpose} Trajanje: ${formatCookieDuration(d.durationUnit, d.durationValue).toLowerCase()}.`}
              />
            ))}
          </SettingsCard>
        ) : null}
      </SettingsSection>
    </>
  );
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
      <LegalAndTracking />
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
