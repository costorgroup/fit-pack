import { dismissCookieNotice, SEED_PASSWORD, staffLogin } from './fixtures-auth';
import { expect, test, URLS } from './fixtures';

test.describe('support inbox (ADR 032)', () => {
  test('a customer writes from the app, support answers from the admin, the customer sees it', async ({
    browser,
  }) => {
    const subject = `Termin dostave ${Date.now().toString(36)}`;
    const customer = await (await browser.newContext()).newPage();
    await customer.goto(`${URLS.app}/login`);
    await dismissCookieNotice(customer);
    await customer.getByLabel('E-pošta').fill('kupac@fitpack.test');
    await customer.getByLabel('Lozinka').fill(SEED_PASSWORD);
    await customer.getByRole('button', { name: 'Prijavi se' }).click();
    await expect(customer).toHaveURL(/dashboard|onboarding/);
    await customer.goto(`${URLS.app}/support`);
    await customer.getByRole('button', { name: 'Nova poruka' }).click();
    const dialog = customer.getByRole('dialog', { name: 'Nova poruka podršci' });
    await dialog.getByRole('textbox', { name: 'Naslov' }).fill(subject);
    await dialog.getByRole('textbox', { name: 'Poruka' }).fill('Može li dostava u 19–21?');
    await dialog.getByRole('button', { name: 'Pošalji' }).click();
    await expect(customer).toHaveURL(/\/support\/[0-9a-f-]{36}$/);
    const thread = customer.url();

    const admin = await (await browser.newContext()).newPage();
    await staffLogin(admin, 'admin@fitpack.test');
    await admin.goto(`${URLS.admin}/support`);
    await admin
      .getByRole('row', { name: new RegExp(subject) })
      .getByRole('link')
      .click();
    await expect(admin.getByRole('heading', { name: new RegExp(subject) })).toBeVisible();
    // An internal note is never shown to the customer.
    await admin.getByRole('radio', { name: 'Interna napomena' }).check();
    await admin.getByRole('textbox', { name: /Napomena/ }).fill('Proveriti kapacitet za 19–21.');
    await admin.getByRole('button', { name: 'Sačuvaj napomenu' }).click();
    await expect(admin.getByText('Proveriti kapacitet za 19–21.')).toBeVisible();
    await admin.getByRole('radio', { name: 'Odgovor kupcu' }).check();
    await admin.getByRole('textbox', { name: 'Odgovor' }).fill('Važi, od ponedeljka 19–21.');
    await admin.getByRole('button', { name: 'Pošalji odgovor' }).click();
    await expect(admin.getByText('Čeka kupca')).toBeVisible();

    await customer.goto(thread);
    await expect(customer.getByText('Važi, od ponedeljka 19–21.')).toBeVisible();
    await expect(customer.getByText('Proveriti kapacitet')).toHaveCount(0);
  });
});
