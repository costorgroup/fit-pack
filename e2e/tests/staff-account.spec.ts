import { staffLogin } from './fixtures-auth';
import { expect, test, URLS } from './fixtures';

test.describe('staff account and driver map (ADR 028)', () => {
  test('"Moj nalog" is its own menu group with a page per topic; edits in dialogs', async ({
    page,
    isMobile,
  }) => {
    await staffLogin(page, 'vozac@fitpack.test');
    await page.goto(`${URLS.admin}/account`);
    await expect(page.getByRole('heading', { name: 'Profil', level: 1 })).toBeVisible();
    await expect(page.getByText('vozac@fitpack.test', { exact: true })).toBeVisible();
    await expect(page.getByText('Vozač', { exact: true })).toBeVisible();
    if (!isMobile) {
      // Sub-navigation of the group: every topic is one click away.
      for (const name of ['Lozinka', 'Prijavljeni uređaji', 'Potvrda u dva koraka']) {
        await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
      }
    }
    await page.goto(`${URLS.admin}/account/password`);
    await page.getByRole('button', { name: 'Promeni lozinku' }).click();
    const dialog = page.getByRole('dialog', { name: 'Promena lozinke' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Nova lozinka', { exact: true }).fill('abcdefghijk');
    await dialog.getByLabel('Ponovite novu lozinku').fill('abcdefghijx');
    await expect(dialog.getByText('Lozinke se ne poklapaju.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Promeni lozinku' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Otkaži', exact: true }).click();
    await page.goto(`${URLS.admin}/account/devices`);
    await expect(page.getByText('ovaj uređaj', { exact: true })).toBeVisible();
    // The old address leads to two-step sign-in.
    await page.goto(`${URLS.admin}/security`);
    await expect(page).toHaveURL(/\/account\/two-step$/);
  });

  test('the driver always sees a map, with their own position', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 44.0142, longitude: 20.9105, accuracy: 25 });
    await staffLogin(page, 'vozac@fitpack.test');
    await page.goto(`${URLS.admin}/driver/today`);
    // A far-future day has no route: the map still opens at the kitchen, with the driver on it.
    await page.getByLabel('Dan', { exact: true }).fill('2030-01-07');
    const map = page.getByRole('region', { name: 'Mapa' });
    await expect(
      map.getByText('Za ovaj dan nemate dodeljenu rutu.', { exact: false }),
    ).toBeVisible();
    await expect(map.locator('.fp-kitchen')).toBeVisible();
    await expect(map.locator('.fp-me')).toBeVisible();
    await expect(map.getByRole('button', { name: 'Moja lokacija' })).toBeVisible();
  });
});
