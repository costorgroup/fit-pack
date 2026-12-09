'use client';

import { type TNotificationPreferences, unwrap } from '@fitpack/api-client';
import { Alert, Card, Switch } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { SCardTitle, SHint, SStack } from './styles';

const PREFS = ['me', 'notification-preferences'] as const;

/** E-mail and phone notification switches (spec §18.2, ADR 021). */
export const NotificationSettings = () => {
  const queryClient = useQueryClient();
  const prefs = useQuery({
    queryKey: PREFS,
    queryFn: () => unwrap(api.GET('/v1/me/notification-preferences')),
  });
  const phones = useQuery({
    queryKey: ['me', 'push-devices'],
    queryFn: () => unwrap(api.GET('/v1/me/push-devices')),
  });
  const save = useMutation({
    mutationFn: (body: TNotificationPreferences) =>
      unwrap(api.PUT('/v1/me/notification-preferences', { body })),
    onSuccess: (data) => queryClient.setQueryData(PREFS, data),
  });
  const p = prefs.data;
  const toggle = (key: keyof TNotificationPreferences) => (e: { target: { checked: boolean } }) =>
    p && save.mutate({ ...p, [key]: e.target.checked });
  return (
    <Card as="section" padding="lg" aria-labelledby="notifications">
      <SStack>
        <SCardTitle id="notifications">Obaveštenja</SCardTitle>
        <SHint>
          Potvrde porudžbina i plaćanja stižu uvek; ovde birate ostala obaveštenja, e-poštom i na
          telefonima na kojima ste ih uključili.
        </SHint>
        {save.error && <Alert tone="danger">{apiErrorText(save.error)}</Alert>}
        {p && (
          <>
            <Switch
              label="Podsetnik pre roka za izbor obroka"
              description="Kada za neki dan još nemamo bezbedan izbor."
              checked={p.cutoffReminders}
              onChange={toggle('cutoffReminders')}
            />
            <Switch
              label="Dostava: na putu i neuspela dostava"
              description="Okvirno vreme dolaska kad vozač krene, i šta dalje ako dostava ne uspe."
              checked={p.deliveryUpdates}
              onChange={toggle('deliveryUpdates')}
            />
            <Switch
              label="Podsetnik za obnovu paketa"
              description="Pre kraja paketa: do kada da obnovite bez pauze i cene za sledeći period."
              checked={p.renewalReminders}
              onChange={toggle('renewalReminders')}
            />
            <Switch
              label="Novosti i ponude"
              description="Najviše nekoliko puta mesečno. Možete se odjaviti bilo kada."
              checked={p.marketing}
              onChange={toggle('marketing')}
            />
          </>
        )}
        {phones.data && (
          <SHint>
            {phones.data.length === 0
              ? 'Obaveštenja na telefonu uključujete u mobilnoj aplikaciji (Profil).'
              : `Telefoni sa obaveštenjima: ${phones.data
                  .map((d) => (d.platform === 'IOS' ? 'iPhone' : 'Android'))
                  .join(', ')}. Isključujete ih u aplikaciji na tom telefonu.`}
          </SHint>
        )}
      </SStack>
    </Card>
  );
};
