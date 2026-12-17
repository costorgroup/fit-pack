import {
  buildStoredConsent,
  serializeStoredConsent,
  type TConsentConfig,
} from '@fitpack/contracts';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CookieSettingsButton } from '../../components/custom/cookie-settings-button';
import { ThemeModeProvider } from '../theme-mode';
import { CookieConsentProvider, useCookieConsent } from './index';
import { resetIntegrations } from './integrations';
import type { TConsentIntegration } from './types';

const config = (analyticsVersion = 1): TConsentConfig => ({
  revisionId: '0b7c1a8e-2a4f-4c33-9d1e-3f6a9b0c1d2e',
  revisionNumber: 4,
  publishedAt: '2027-01-01T00:00:00Z',
  categories: [
    {
      key: 'necessary',
      label: 'Neophodni',
      description: 'Uvek.',
      required: true,
      version: 1,
      definitions: [],
    },
    {
      key: 'analytics',
      label: 'Analitički',
      description: 'Merenje.',
      required: false,
      version: analyticsVersion,
      definitions: [
        {
          id: 'd1',
          name: '_test_a',
          label: 'Test merenje',
          provider: 'Test',
          party: 'FIRST_PARTY',
          technology: 'HTTP_COOKIE',
          purpose: 'Broji posete.',
          privacyPolicyUrl: null,
          domain: null,
          durationUnit: 'MONTHS',
          durationValue: 13,
          applications: ['WEBSITE'],
        },
      ],
    },
  ],
});

const integration = () => {
  const adapter = {
    key: 'test-analytics',
    category: 'analytics',
    enable: vi.fn<() => void>(),
    disable: vi.fn<() => void>(),
    cleanup: { cookies: [{ name: /^_test_/ }], localStorage: ['test-analytics-id'] },
  } satisfies TConsentIntegration;
  return adapter;
};

const Probe = () => {
  const consent = useCookieConsent();
  return (
    <output data-testid="probe">{consent.hasConsent('analytics') ? 'granted' : 'denied'}</output>
  );
};

const mount = (props: {
  load?: () => Promise<TConsentConfig | null>;
  record?: (input: unknown) => Promise<unknown>;
  adapter?: TConsentIntegration;
}) => {
  const record = vi.fn(props.record ?? (async () => ({})));
  render(
    <ThemeModeProvider>
      <CookieConsentProvider
        app="WEBSITE"
        loadConfiguration={props.load ?? (async () => config())}
        recordConsent={record}
        policyHref="/cookies"
        integrations={props.adapter ? [props.adapter] : []}
      >
        <Probe />
        <CookieSettingsButton />
      </CookieConsentProvider>
    </ThemeModeProvider>,
  );
  return { record };
};

const storeConsent = (granted: boolean, version = 1) => {
  const stored = buildStoredConsent(
    config(version),
    { analytics: granted },
    '7d1f0a52-55a4-4c7e-9a43-7b0c4b8f1e21',
  );
  document.cookie = `fp-consent=${serializeStoredConsent(stored)}; path=/`;
};

afterEach(() => resetIntegrations());

describe('CookieConsentProvider', () => {
  it('shows nothing and allows nothing optional when nothing is published', async () => {
    const adapter = integration();
    mount({ load: async () => null, adapter });
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('denied'));
    expect(screen.queryByRole('region', { name: 'Vaša privatnost je važna' })).toBeNull();
    expect(adapter.enable).not.toHaveBeenCalled();
  });

  it('fails closed when the configuration cannot be loaded', async () => {
    const adapter = integration();
    mount({ load: async () => Promise.reject(new Error('offline')), adapter });
    await act(async () => undefined);
    expect(screen.queryByText('Vaša privatnost je važna')).toBeNull();
    expect(adapter.enable).not.toHaveBeenCalled();
  });

  it('asks a new visitor and starts nothing optional before a choice', async () => {
    const adapter = integration();
    mount({ adapter });
    expect(await screen.findByText('Vaša privatnost je važna')).toBeTruthy();
    expect(adapter.enable).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Samo neophodni' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Prihvati sve' })).toBeTruthy();
  });

  it('"Only necessary" records a refusal and never enables the integration', async () => {
    const adapter = integration();
    const { record } = mount({ adapter });
    await userEvent.click(await screen.findByRole('button', { name: 'Samo neophodni' }));
    await waitFor(() => expect(record).toHaveBeenCalledTimes(1));
    expect(record.mock.calls[0]![0]).toMatchObject({
      app: 'WEBSITE',
      decision: 'NECESSARY_ONLY',
      choices: { analytics: false },
    });
    expect(document.cookie).toContain('fp-consent=');
    expect(screen.queryByText('Vaša privatnost je važna')).toBeNull();
    expect(adapter.enable).not.toHaveBeenCalled();
  });

  it('"Accept all" enables only after the server confirms', async () => {
    const adapter = integration();
    let confirm: () => void = () => undefined;
    const { record } = mount({
      adapter,
      record: () => new Promise<void>((resolve) => (confirm = resolve)),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Prihvati sve' }));
    expect(record).toHaveBeenCalledTimes(1);
    expect(adapter.enable).not.toHaveBeenCalled();
    await act(async () => confirm());
    await waitFor(() => expect(adapter.enable).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('probe').textContent).toBe('granted');
  });

  it('does not grant anything when saving a grant fails', async () => {
    const adapter = integration();
    mount({ adapter, record: async () => Promise.reject(new Error('offline')) });
    await userEvent.click(await screen.findByRole('button', { name: 'Prihvati sve' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Vaša privatnost je važna')).toBeTruthy();
    expect(adapter.enable).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('fp-consent=');
  });

  it('starts the dialog with nothing switched on and discards unsaved changes', async () => {
    const { record } = mount({});
    await userEvent.click(await screen.findByRole('button', { name: 'Prilagodi' }));
    const analytics = screen.getByRole('switch', { name: 'Analitički' }) as HTMLInputElement;
    const necessary = screen.getByRole('switch', { name: 'Neophodni' }) as HTMLInputElement;
    expect(analytics.checked).toBe(false);
    expect(necessary.checked).toBe(true);
    expect(necessary.disabled).toBe(true);
    await userEvent.click(analytics);
    expect(analytics.checked).toBe(true);
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(record).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('fp-consent=');
    // The banner is back: closing is not a choice.
    expect(screen.getByText('Vaša privatnost je važna')).toBeTruthy();
  });

  it('lists the technologies behind a category', async () => {
    mount({});
    await userEvent.click(await screen.findByRole('button', { name: 'Prilagodi' }));
    await userEvent.click(screen.getByRole('button', { name: 'Prikaži detalje: Analitički' }));
    expect(screen.getByText('_test_a')).toBeTruthy();
    expect(screen.getByText('13 meseci')).toBeTruthy();
  });

  it('withdraws at once: disables the integration and removes its storage', async () => {
    storeConsent(true);
    document.cookie = '_test_a=1; path=/';
    window.localStorage.setItem('test-analytics-id', 'x');
    const adapter = integration();
    // The server never answers: a withdrawal must not wait for it.
    const { record } = mount({ adapter, record: () => new Promise(() => undefined) });
    await waitFor(() => expect(adapter.enable).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Vaša privatnost je važna')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Podešavanja kolačića' }));
    const analytics = screen.getByRole('switch', { name: 'Analitički' }) as HTMLInputElement;
    expect(analytics.checked).toBe(true);
    await userEvent.click(analytics);
    await userEvent.click(screen.getByRole('button', { name: 'Sačuvaj izbor' }));

    await waitFor(() => expect(adapter.disable).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('probe').textContent).toBe('denied');
    expect(document.cookie).not.toContain('_test_a=');
    expect(window.localStorage.getItem('test-analytics-id')).toBeNull();
    expect(record.mock.calls[0]![0]).toMatchObject({
      decision: 'WITHDRAW',
      choices: { analytics: false },
    });
    // Auth and other necessary storage are untouched.
    expect(document.cookie).toContain('fp-consent=');
  });

  it('asks again after a material change and ignores the old grant', async () => {
    storeConsent(true, 1);
    const adapter = integration();
    mount({ adapter, load: async () => config(2) });
    expect(await screen.findByText('Vaša privatnost je važna')).toBeTruthy();
    expect(adapter.enable).not.toHaveBeenCalled();
    expect(screen.getByTestId('probe').textContent).toBe('denied');
  });

  it('keeps a refusal without asking again', async () => {
    storeConsent(false, 1);
    const adapter = integration();
    mount({ adapter, load: async () => config(3) });
    await act(async () => undefined);
    expect(screen.queryByText('Vaša privatnost je važna')).toBeNull();
    expect(adapter.enable).not.toHaveBeenCalled();
  });
});
