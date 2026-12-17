import type { Page, Route } from '@playwright/test';
import { expect, test, URLS } from './fixtures';

const REVISION = '6f1d3a2b-4c5d-4e6f-8a9b-0c1d2e3f4a5b';
const config = {
  revisionId: REVISION,
  revisionNumber: 99,
  publishedAt: '2027-01-01T00:00:00Z',
  categories: [
    {
      key: 'necessary',
      label: 'Neophodni',
      description: 'Bez njih FitPack ne radi.',
      required: true,
      version: 1,
      definitions: [],
    },
    {
      key: 'analytics',
      label: 'Analitički',
      description: 'Merenje korišćenja.',
      required: false,
      version: 1,
      definitions: [
        {
          id: 'e2e-1',
          name: '_e2e_measure',
          label: 'Test merenje',
          provider: 'Test',
          party: 'FIRST_PARTY',
          technology: 'HTTP_COOKIE',
          purpose: 'Samo za proveru.',
          privacyPolicyUrl: null,
          domain: null,
          durationUnit: 'MONTHS',
          durationValue: 13,
          applications: ['WEBSITE'],
        },
      ],
    },
  ],
};

/** An optional purpose on offer (FitPack has none yet), with receipts recorded in memory. */
const withOptionalPurpose = async (page: Page) => {
  const receipts: unknown[] = [];
  // route.fetch() keeps the API's CORS headers; only the body is replaced.
  await page.route('**/v1/privacy/cookies/configuration?app=WEBSITE', async (route: Route) =>
    route.fulfill({ response: await route.fetch(), json: config }),
  );
  await page.route('**/v1/privacy/cookies/consent', async (route: Route) => {
    if (route.request().method() !== 'POST') return route.continue();
    receipts.push(route.request().postDataJSON());
    // The real API refuses the made-up revision (409) before writing anything; its CORS
    // headers are kept and the answer replaced with a recorded receipt.
    await route.fulfill({ response: await route.fetch(), status: 201, json: { consentId: 'x' } });
  });
  return receipts;
};

const banner = (page: Page) => page.getByRole('region', { name: 'Vaša privatnost je važna' });

test.describe('cookie consent', () => {
  test('with only necessary technologies: no banner, no third-party requests, registry in settings', async ({
    page,
    context,
  }) => {
    const hosts = new Set<string>();
    page.on('request', (request) => hosts.add(new URL(request.url()).hostname));
    await page.goto(URLS.website);
    await expect(page.getByRole('contentinfo')).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(banner(page)).toHaveCount(0);
    expect([...hosts].filter((h) => h !== 'localhost')).toEqual([]);
    expect((await context.cookies()).map((c) => c.name)).toEqual([]);

    await page
      .getByRole('contentinfo')
      .getByRole('button', { name: 'Podešavanja kolačića' })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Podešavanja kolačića' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('switch', { name: 'Neophodni' })).toBeChecked();
    await expect(dialog.getByRole('switch', { name: 'Neophodni' })).toBeDisabled();
  });

  test('asks before anything optional and records "only necessary"', async ({ page, context }) => {
    const receipts = await withOptionalPurpose(page);
    await page.goto(URLS.website);
    await expect(banner(page)).toBeVisible({ timeout: 15_000 });
    await expect(banner(page).getByRole('button', { name: 'Samo neophodni' })).toBeVisible();
    await banner(page).getByRole('button', { name: 'Samo neophodni' }).click();
    await expect(banner(page)).toHaveCount(0);
    expect(receipts).toEqual([
      expect.objectContaining({
        decision: 'NECESSARY_ONLY',
        choices: { analytics: false },
        app: 'WEBSITE',
      }),
    ]);
    expect((await context.cookies()).some((c) => c.name === 'fp-consent')).toBe(true);
    await page.reload();
    await expect(page.getByRole('contentinfo')).toBeVisible();
    await expect(banner(page)).toHaveCount(0);
  });

  test('closing the customization dialog grants nothing', async ({ page, context }) => {
    const receipts = await withOptionalPurpose(page);
    await page.goto(URLS.website);
    await expect(banner(page)).toBeVisible({ timeout: 15_000 });
    await banner(page).getByRole('button', { name: 'Prilagodi' }).click();
    const dialog = page.getByRole('dialog', { name: 'Podešavanja kolačića' });
    await expect(dialog.getByRole('switch', { name: 'Analitički' })).not.toBeChecked();
    await dialog.getByText('Analitički', { exact: true }).click();
    await expect(dialog.getByRole('switch', { name: 'Analitički' })).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(banner(page)).toBeVisible();
    expect(receipts).toEqual([]);
    expect((await context.cookies()).some((c) => c.name === 'fp-consent')).toBe(false);
  });
});
