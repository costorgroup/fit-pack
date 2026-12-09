import { Alert, Button } from '@fitpack/ui-native';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { useAuth } from '@/lib/auth';
import {
  disablePush,
  enablePush,
  isDevelopmentToken,
  isPushEnabled,
  storedPushToken,
} from '@/lib/push';
import { SettingsCard, SettingsToggleRow } from '../settings-list';

type TState = { enabled: boolean; development: boolean; message: string | null; denied: boolean };

/**
 * "Obaveštenja na telefonu" (ADR 021): the same reminders and delivery news as the e-mails
 * above, on this phone. The choice is per phone and per account.
 */
export const PushSettings = () => {
  const auth = useAuth();
  const userId = auth.status === 'signedIn' ? auth.me.id : null;
  const [state, setState] = useState<TState>({
    enabled: false,
    development: false,
    message: null,
    denied: false,
  });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!userId) return;
    void (async () => {
      const enabled = await isPushEnabled(userId);
      const token = await storedPushToken();
      setState((s) => ({ ...s, enabled, development: enabled && isDevelopmentToken(token) }));
    })();
  }, [userId]);

  const toggle = async (on: boolean) => {
    if (!userId) return;
    setBusy(true);
    try {
      if (!on) {
        await disablePush();
        setState({ enabled: false, development: false, message: null, denied: false });
        return;
      }
      const outcome = await enablePush(userId);
      if (outcome.status === 'enabled')
        setState({ enabled: true, development: outcome.development, message: null, denied: false });
      else if (outcome.status === 'denied')
        setState({
          enabled: false,
          development: false,
          denied: true,
          message: 'Obaveštenja su isključena u podešavanjima telefona.',
        });
      else setState({ enabled: false, development: false, denied: false, message: outcome.reason });
    } catch {
      setState((s) => ({ ...s, message: 'Nije uspelo. Proverite vezu i pokušajte ponovo.' }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SettingsCard>
        <SettingsToggleRow
          icon="phone"
          label="Obaveštenja na ovom telefonu"
          detail="Podsetnik pre roka za izbor obroka, dostava na putu i neuspela dostava."
          value={state.enabled}
          disabled={busy}
          onChange={(on) => void toggle(on)}
        />
      </SettingsCard>
      {state.development ? (
        <Alert
          tone="warning"
          title="Razvojna oznaka"
          message="Ova verzija aplikacije nema pravu oznaku za obaveštenja: beležimo ih u administraciji (Razvoj → Razvojna obaveštenja), ali ne stižu na telefon."
        />
      ) : null}
      {state.message ? <Alert tone="info" message={state.message} /> : null}
      {state.denied ? (
        <Button
          label="Otvori podešavanja telefona"
          variant="secondary"
          onPress={() => void Linking.openSettings()}
        />
      ) : null}
    </>
  );
};
