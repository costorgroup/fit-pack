'use client';

import {
  buildStoredConsent,
  classifyDecision,
  evaluateConsent,
  type TConsentConfig,
  type TStoredConsent,
} from '@fitpack/contracts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../locale';
import { CookieConsentBanner } from '../../components/custom/cookie-consent-banner';
import { CookiePreferencesModal } from '../../components/custom/cookie-preferences-modal';
import { CookieConsentContext } from './context';
import { syncIntegrations } from './integrations';
import { newConsentId, readConsentCookie, writeConsentCookie } from './storage';
import type { TConsentIntegration, TCookieConsentProviderProps } from './types';

const NO_INTEGRATIONS: readonly TConsentIntegration[] = [];

const errorCode = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error
    ? (error as { code?: unknown }).code
    : undefined;

/**
 * Cookie consent for one browser application (ADR 037). Fails closed: until a valid decision
 * for the published configuration exists — and whenever the configuration cannot be loaded —
 * only necessary technologies are allowed. Grants take effect only after the server confirms
 * them; refusals and withdrawals take effect at once and are confirmed in the background.
 * Renders the first-visit banner and the preferences dialog itself.
 */
export const CookieConsentProvider = ({
  app,
  loadConfiguration,
  recordConsent,
  policyHref,
  integrations = NO_INTEGRATIONS,
  bannerHidden = false,
  children,
}: TCookieConsentProviderProps) => {
  const t = useT();
  const [config, setConfig] = useState<TConsentConfig | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [stored, setStored] = useState<TStoredConsent | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const inFlight = useRef(false);
  const load = useRef(loadConfiguration);
  const record = useRef(recordConsent);
  useEffect(() => {
    load.current = loadConfiguration;
    record.current = recordConsent;
  }, [loadConfiguration, recordConsent]);

  const reload = useCallback(async () => {
    try {
      setConfig(await load.current());
      setStatus('ready');
    } catch {
      setConfig(null);
      setStatus('unavailable');
    }
  }, []);

  useEffect(() => {
    // The cookie exists only in the browser; read it after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStored(readConsentCookie());
    void reload();
  }, [reload]);

  const state = useMemo(
    () => evaluateConsent(status === 'ready' ? config : null, stored),
    [config, status, stored],
  );

  useEffect(() => {
    if (syncIntegrations(integrations, state.grants).reload) window.location.reload();
  }, [integrations, state.grants]);

  const optional = useMemo(
    () => (status === 'ready' && config ? config.categories.filter((c) => !c.required) : []),
    [config, status],
  );

  const send = useCallback(
    (cfg: TConsentConfig, consent: TStoredConsent, decision: ReturnType<typeof classifyDecision>) =>
      record.current({
        revisionId: cfg.revisionId,
        app,
        decision,
        consentId: consent.id,
        choices: Object.fromEntries(
          cfg.categories
            .filter((c) => !c.required)
            .map((c) => [c.key, consent.c[c.key]?.[0] === 1]),
        ),
      }),
    [app],
  );

  // A refusal saved while offline is confirmed on a later visit.
  useEffect(() => {
    if (status !== 'ready' || !config || !stored?.p || stored.rev !== config.revisionNumber) return;
    if (inFlight.current) return;
    const confirmed = { ...stored };
    delete confirmed.p;
    const selection = Object.fromEntries(
      Object.entries(stored.c).map(([k, [on]]) => [k, on === 1]),
    );
    void send(config, stored, classifyDecision(config, selection, null))
      .then(() => {
        writeConsentCookie(confirmed);
        setStored(confirmed);
      })
      .catch(() => undefined);
  }, [status, config, stored, send]);

  const decide = useCallback(
    async (selection: Readonly<Record<string, boolean>>): Promise<boolean> => {
      if (status !== 'ready' || !config) return false;
      const consentId = stored?.id ?? newConsentId();
      const next = buildStoredConsent(config, selection, consentId);
      const decision = classifyDecision(config, selection, stored);
      const grantsMore = optional.some((c) => selection[c.key] && !state.grants[c.key]);
      setError(null);
      if (!grantsMore) {
        // Refusing or withdrawing never waits for the network.
        const pending = { ...next, p: 1 as const };
        writeConsentCookie(pending);
        setStored(pending);
      }
      setSaving(true);
      inFlight.current = true;
      try {
        await send(config, next, decision);
        writeConsentCookie(next);
        setStored(next);
        return true;
      } catch (e) {
        if (errorCode(e) === 'CONSENT_REVISION_STALE') {
          await reload();
          setError(t('cookies.updated'));
          return false;
        }
        if (grantsMore) setError(t('cookies.saveFailed'));
        return !grantsMore;
      } finally {
        inFlight.current = false;
        setSaving(false);
      }
    },
    [status, config, stored, optional, state.grants, send, reload, t],
  );

  const value = useMemo(
    () => ({
      ...state,
      app,
      status,
      config: status === 'ready' ? config : null,
      policyHref,
      hasConsent: (category: string) => state.grants[category] === true,
      saved: Object.fromEntries(optional.map((c) => [c.key, state.grants[c.key] === true])),
      acceptAll: () => decide(Object.fromEntries(optional.map((c) => [c.key, true]))),
      rejectAll: () => decide({}),
      save: decide,
      saving,
      error,
      preferencesOpen,
      openPreferences: () => {
        setError(null);
        setPreferencesOpen(true);
      },
      closePreferences: () => setPreferencesOpen(false),
      bannerHidden,
    }),
    [
      state,
      app,
      status,
      config,
      policyHref,
      optional,
      decide,
      saving,
      error,
      preferencesOpen,
      bannerHidden,
    ],
  );

  return (
    <CookieConsentContext.Provider value={value}>
      {children}
      <CookieConsentBanner />
      <CookiePreferencesModal />
    </CookieConsentContext.Provider>
  );
};

export { useCookieConsent, useOptionalCookieConsent } from './context';
export type { TConsentIntegration, TCookieConsentProviderProps } from './types';
