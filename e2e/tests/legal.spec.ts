import type { Page } from '@playwright/test';
import { API, dismissCookieNotice, SEED_PASSWORD } from './fixtures-auth';
import { expect, test, URLS } from './fixtures';

const doc = (id: string, type: string, title: string, requiredAction: string) => ({
  id,
  type,
  title,
  versionLabel: '2027-02',
  locale: 'sr-Latn-RS',
  changeSummary: 'Novi rok za otkazivanje i jasniji opis dostave.',
  requiresReview: true,
  status: 'ACTIVE',
  effectiveAt: '2027-02-01T09:00:00Z',
  publishedAt: '2027-02-01T09:00:00Z',
  supersededAt: null,
  pendingLegalReview: false,
  requiredAction,
  content: '## Član 1\n\nTekst dokumenta za proveru prikaza.',
  contentHash: 'a'.repeat(64),
});
const TERMS = doc(
  '11111111-1111-4111-8111-111111111111',
  'TERMS_AND_CONDITIONS',
  'Uslovi korišćenja',
  'ACCEPTED',
);
const PRIVACY = doc(
  '22222222-2222-4222-8222-222222222222',
  'PRIVACY_POLICY',
  'Politika privatnosti',
  'ACKNOWLEDGED',
);

const signIn = async (page: Page) => {
  await page.goto(`${URLS.app}/login`);
  await dismissCookieNotice(page);
  await expect(page.getByRole('button', { name: 'Prijavi se' })).toBeEnabled();
  await page.getByLabel('E-pošta').fill('kupac@fitpack.test');
  await page.getByLabel('Lozinka').fill(SEED_PASSWORD);
  await page.getByRole('button', { name: 'Prijavi se' }).click();
};

test.describe('legal documents', () => {
  test('sign-up asks for the exact versions with two separate boxes', async ({ page }) => {
    await page.route(`${API}/legal/documents`, (route) =>
      route.fulfill({ json: [TERMS, PRIVACY] }),
    );
    await page.goto(`${URLS.app}/register`);
    await dismissCookieNotice(page);
    const accept = page.getByRole('checkbox', {
      name: 'Prihvatam uslove korišćenja (verzija 2027-02)',
    });
    const acknowledge = page.getByRole('checkbox', {
      name: 'Upoznat/a sam sa politikom privatnosti (verzija 2027-02)',
    });
    await expect(accept).toBeVisible({ timeout: 15_000 });
    await expect(accept).not.toBeChecked();
    await expect(acknowledge).not.toBeChecked();
    await page.getByLabel('E-pošta').fill('neko@e2e.fitpack.test');
    await page.getByRole('button', { name: 'Pročitaj: Uslovi korišćenja' }).click();
    await expect(page.getByRole('dialog', { name: 'Uslovi korišćenja' })).toBeVisible();
    await page.getByRole('button', { name: 'Gotovo' }).click();
    // The form kept what was typed.
    await expect(page.getByLabel('E-pošta')).toHaveValue('neko@e2e.fitpack.test');
    await page.getByRole('button', { name: 'Napravi nalog' }).click();
    await expect(page.getByText('Potvrdite oba dokumenta da biste otvorili nalog.')).toBeVisible();
  });

  test('a signed-in customer must review an update before using the app', async ({ page }) => {
    let confirmed = false;
    await page.route(`${API}/legal/status`, async (route) =>
      route.fulfill({
        response: await route.fetch(),
        json: confirmed
          ? { allowed: true, outstanding: [] }
          : {
              allowed: false,
              outstanding: [{ type: TERMS.type, action: 'ACCEPTED', document: TERMS }],
            },
      }),
    );
    await page.route(`${API}/legal/acceptances`, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      expect(route.request().postDataJSON()).toEqual({
        items: [{ documentVersionId: TERMS.id, action: 'ACCEPTED' }],
      });
      confirmed = true;
      // The real endpoint answers 422 for this made-up id; keep its CORS headers, replace the rest.
      const response = await route.fetch();
      await route.fulfill({ response, status: 201, json: { allowed: true, outstanding: [] } });
    });
    await signIn(page);
    const dialog = page.getByRole('alertdialog', { name: 'Ažurirali smo uslove korišćenja' });
    await expect(dialog).toBeVisible({ timeout: 15_000 });
    await expect(dialog.getByText('Novi rok za otkazivanje i jasniji opis dostave.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Zatvori' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    const confirm = dialog.getByRole('button', { name: 'Potvrdi i nastavi' });
    await expect(confirm).toBeDisabled();
    await dialog
      .getByRole('checkbox', { name: 'Prihvatam uslove korišćenja (verzija 2027-02)' })
      .check();
    await confirm.click();
    await expect(dialog).toHaveCount(0);
    // The app continues where the account is (dashboard, or onboarding for this demo account).
    await expect(page).toHaveURL(/\/(dashboard|onboarding)/);
  });
});
