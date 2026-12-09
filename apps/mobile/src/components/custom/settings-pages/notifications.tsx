import { type TNotificationPreferences, unwrap } from '@fitpack/api-client';
import { Alert } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PushSettings } from '../push-settings';
import { SettingsCard, SettingsNote, SettingsSection, SettingsToggleRow } from '../settings-list';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

const PREFS = ['me', 'notification-preferences'] as const;

/** One set of switches for e-mail and phone (ADR 021); orders and payments always arrive. */
export const NotificationsPage = () => {
  const queryClient = useQueryClient();
  const prefs = useQuery({
    queryKey: PREFS,
    queryFn: () => unwrap(api.GET('/v1/me/notification-preferences')),
  });
  const save = useMutation({
    mutationFn: (body: TNotificationPreferences) =>
      unwrap(api.PUT('/v1/me/notification-preferences', { body })),
    onSuccess: (data) => queryClient.setQueryData(PREFS, data),
  });
  const p = prefs.data;
  const set = (key: keyof TNotificationPreferences) => (value: boolean) =>
    p && save.mutate({ ...p, [key]: value });
  return (
    <>
      <SettingsSection title="Ovaj telefon">
        <PushSettings />
      </SettingsSection>
      <SettingsSection title="Šta vam javljamo">
        {save.isError ? <Alert tone="danger" message={errorMessage(save.error)} /> : null}
        {p ? (
          <SettingsCard>
            <SettingsToggleRow
              icon="calendar"
              label="Podsetnik pre roka"
              detail="Kad za neki dan još nemamo bezbedan izbor obroka."
              value={p.cutoffReminders}
              onChange={set('cutoffReminders')}
            />
            <SettingsToggleRow
              icon="deliveries"
              label="Dostava"
              detail="Na putu (okvirno vreme dolaska) i neuspela dostava."
              value={p.deliveryUpdates}
              onChange={set('deliveryUpdates')}
            />
            <SettingsToggleRow
              icon="wallet"
              label="Obnova paketa"
              detail="Pre kraja paketa: rok za obnovu bez pauze i cene sledećeg perioda."
              value={p.renewalReminders}
              onChange={set('renewalReminders')}
            />
            <SettingsToggleRow
              icon="leaf"
              label="Novosti i ponude"
              detail="Samo e-poštom, najviše nekoliko puta mesečno."
              value={p.marketing}
              onChange={set('marketing')}
            />
          </SettingsCard>
        ) : null}
        <SettingsNote>
          Važi za e-poštu i za telefone sa uključenim obaveštenjima. Potvrde porudžbina i plaćanja
          stižu uvek.
        </SettingsNote>
      </SettingsSection>
    </>
  );
};
