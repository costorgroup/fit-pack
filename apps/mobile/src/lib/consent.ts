import AsyncStorage from '@react-native-async-storage/async-storage';
import { createConsentTransport } from '@fitpack/api-client';
import {
  buildStoredConsent,
  classifyDecision,
  CONSENT_COOKIE_NAME,
  evaluateConsent,
  parseStoredConsent,
  type TConsentConfig,
  type TStoredConsent,
} from '@fitpack/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';

/**
 * Tracking choices of the native app (ADR 037). The app has no browser cookies; it would keep
 * its own decision on the device, evaluated with the same fail-closed rules as the web. Today
 * the published configuration offers no optional category for MOBILE, so nothing is asked.
 * Apple's App Tracking Transparency is a separate system prompt, needed only if an SDK ever
 * tracks across other companies' apps.
 */
const transport = createConsentTransport(api, 'MOBILE');
const KEY = CONSENT_COOKIE_NAME;
export const MOBILE_CONSENT_KEY = ['consent', 'MOBILE'] as const;

const readStored = async (): Promise<TStoredConsent | null> =>
  parseStoredConsent(await AsyncStorage.getItem(KEY).catch(() => null));

const newId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

export const useMobileConsent = () => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: MOBILE_CONSENT_KEY,
    queryFn: async () => {
      const [config, stored] = await Promise.all([
        transport.loadConfiguration().catch(() => null),
        readStored(),
      ]);
      return { config, stored, state: evaluateConsent(config, stored) };
    },
    staleTime: 5 * 60_000,
  });

  /** Grants wait for the server; refusals and withdrawals apply on the device at once. */
  const save = async (config: TConsentConfig, selection: Record<string, boolean>) => {
    const stored = query.data?.stored ?? null;
    const next = buildStoredConsent(config, selection, stored?.id ?? newId());
    const grantsMore = config.categories.some(
      (c) => !c.required && selection[c.key] && !query.data?.state.grants[c.key],
    );
    if (!grantsMore) await AsyncStorage.setItem(KEY, JSON.stringify(next));
    await transport.recordConsent({
      revisionId: config.revisionId,
      decision: classifyDecision(config, selection, stored),
      consentId: next.id,
      choices: Object.fromEntries(
        config.categories.filter((c) => !c.required).map((c) => [c.key, !!selection[c.key]]),
      ),
    });
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    await queryClient.invalidateQueries({ queryKey: MOBILE_CONSENT_KEY });
  };

  return { ...query, save };
};
