import type { Page } from '@playwright/test';
import { staffLogin } from './fixtures-auth';
import { expect, test, URLS } from './fixtures';

const noHorizontalScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

test.describe('public prices and menu (website)', () => {
  test('pricing shows published gross prices per plan', async ({ page }) => {
    await page.goto(`${URLS.website}/pricing`);
    await expect(
      page.getByRole('heading', { level: 1, name: /Cene paketa — Kragujevac/ }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Celodnevni paket' })).toBeVisible();
    const table = page.getByRole('table', { name: 'Cene paketa Celodnevni paket' });
    await expect(table).toContainText('RSD');
    // Prices follow the calorie level (ADR 038).
    const at2000 = await table.innerText();
    await page.getByText('3000 kcal', { exact: true }).click();
    await expect(table).not.toHaveText(at2000, { useInnerText: true });
    await noHorizontalScroll(page);
  });

  test('weekly menu shows one day of one diet with a choice for every meal', async ({ page }) => {
    await page.goto(`${URLS.website}/weekly-menu`);
    await expect(page.getByRole('heading', { level: 1, name: /Nedeljni meni/ })).toBeVisible();
    for (const name of ['Doručak', 'Užine', 'Ručak', 'Večera']) {
      const meal = page.getByRole('region', { name, exact: true });
      await expect(
        meal.getByText(name === 'Užine' ? /biraš 2 od \d/ : /biraš 1 od \d/),
      ).toBeVisible();
      expect(await meal.getByRole('listitem').count()).toBeGreaterThan(1);
    }
    await expect(page.getByText(/Alergeni: .*mleko/).first()).toBeVisible();
    await noHorizontalScroll(page);
  });

  test('weekly menu: a closed allergen note stays closed, the plan offer is below', async ({
    page,
  }) => {
    await page.goto(`${URLS.website}/weekly-menu`);
    await page.waitForLoadState('networkidle');
    const note = page.getByRole('status').filter({ hasText: 'Alergeni i nutritivne vrednosti' });
    await expect(note).toBeVisible();
    await note.getByRole('button', { name: 'Zatvori' }).click();
    await expect(note).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Doručak', exact: true })).toBeVisible();
    await expect(note).toHaveCount(0);
    const offer = page.getByRole('region', { name: 'Jedi zdravo, a kuvanje prepusti nama' });
    await expect(offer.getByRole('link', { name: 'Napravi plan' })).toBeVisible();
    await noHorizontalScroll(page);
  });

  test('weekly menu switches diet and day, and every meal has a photo', async ({ page }) => {
    await page.goto(`${URLS.website}/weekly-menu`);
    const meals = page.locator('main li:has(h3)');
    const titles = async () => (await meals.locator('h3').allInnerTexts()).join('|');
    await expect(meals.locator('img')).toHaveCount(await meals.count());
    const photo = meals.locator('img').first();
    await photo.scrollIntoViewIfNeeded();
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    const balanced = await titles();
    await page.getByText('Vegansko', { exact: true }).click();
    await expect(page.getByRole('radio', { name: 'Vegansko' })).toBeChecked();
    await expect.poll(titles).not.toBe(balanced);
    await expect(meals.getByText(/mleko|jaja|riba/)).toHaveCount(0);
    // The diet stays while the day changes.
    const firstDay = await titles();
    await page.getByLabel('Dan', { exact: true }).selectOption({ index: 1 });
    await expect.poll(titles).not.toBe(firstDay);
    await expect(page.getByRole('radio', { name: 'Vegansko' })).toBeChecked();
    await noHorizontalScroll(page);
  });
});

test.describe('pricing and menus (admin)', () => {
  test('price book shows margins and the cost basis', async ({ page }) => {
    await staffLogin(page, 'admin@fitpack.test');
    await page.goto(`${URLS.admin}/price-books`);
    // A database seeded before ADR 029 also has the earlier book (7 i 21 dan replaced it).
    await page
      .getByRole('link', { name: /^Kragujevac — DEMO cenovnik/ })
      .first()
      .click();
    await expect(page.getByRole('heading', { name: 'Osnova troškova' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Cene paketa' })).toContainText('U redu');
    await noHorizontalScroll(page);
  });

  test('menu, kitchen safety, delivery settings and packages render', async ({ page }) => {
    await staffLogin(page, 'admin@fitpack.test');
    await page.goto(`${URLS.admin}/menus`);
    await page
      .getByRole('link', { name: /DEMO meni/ })
      .first()
      .click();
    await expect(page.getByRole('heading', { name: 'Dani rotacije' })).toBeVisible();
    await page.goto(`${URLS.admin}/kitchen-safety`);
    await expect(page.getByRole('heading', { name: 'Matrica unakrsnog kontakta' })).toBeVisible();
    await expect(page.getByText('Bez potvrđene kontrole').first()).toBeVisible();
    await page.goto(`${URLS.admin}/delivery-settings`);
    await expect(page.getByRole('heading', { name: 'Periodi i termini' })).toBeVisible();
    await page.goto(`${URLS.admin}/packages`);
    await expect(page.getByRole('table', { name: 'Paketi' })).toContainText('Celodnevni paket');
    await page.goto(`${URLS.admin}/costs`);
    await expect(page.getByRole('table', { name: 'Istorija pretpostavki' })).toBeVisible();
    await noHorizontalScroll(page);
  });

  test('menu builder: drag recipes into meal groups, combine two, add a day', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Drag and drop menu building is a desktop workflow');
    // The meal boxes and the recipe list both in view: no scrolling in the middle of a drag.
    await page.setViewportSize({ width: 1440, height: 1100 });
    const name = `E2E meni ${Date.now().toString(36)}`;
    await staffLogin(page, 'admin@fitpack.test');
    await page.goto(`${URLS.admin}/menus`);
    await page.getByRole('button', { name: 'Novi meni' }).click();
    const dialog = page.getByRole('dialog', { name: 'Novi meni' });
    await dialog.getByLabel('Naziv').fill(name);
    await dialog.getByRole('button', { name: 'Napravi meni' }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

    const lunch = page.getByRole('region', { name: 'Ručak', exact: true });
    // Editing turns on once the staff permissions are loaded.
    await expect(lunch.getByText('Prevucite recept ovde')).toBeVisible();
    await page.waitForLoadState('networkidle');
    const recipe = (text: string) =>
      page
        .getByRole('complementary', { name: 'Recepti' })
        .getByRole('button', { name: new RegExp(text) })
        .first();
    // Demo recipe | recipe of the real menu (`pnpm db:menu` retires the demo ones).
    await recipe('Salata od kinoe|Losos poke činija').dragTo(lunch);
    await expect(lunch.getByRole('article')).toHaveCount(1);
    // A second recipe dropped on the meal is served together with it.
    await recipe('Banana sa orasima|Edamame').dragTo(lunch.getByRole('article').first());
    await expect(lunch.getByRole('article').first()).toContainText(/Banana sa orasima|Edamame/);
    // A third, dropped on the box's free area, becomes an alternative.
    await recipe('Piletina, kinoa i avokado|Burito činija sa piletinom').dragTo(
      lunch.getByText('Prevucite recept ovde za još jednu alternativu'),
    );
    await expect(lunch.getByRole('article')).toHaveCount(2);

    await page.getByRole('button', { name: 'Kopiraj dan na kraj' }).click();
    await expect(page.getByRole('button', { name: /Dan 2/ })).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Ručak', exact: true }).getByRole('article'),
    ).toHaveCount(2);

    // Clean up the draft.
    await page.getByRole('button', { name: 'Obriši', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Obriši' }).click();
    await expect(page).toHaveURL(/\/menus$/);
  });

  test('kitchen staff cannot see price books in the navigation they lack', async ({ page }) => {
    await staffLogin(page, 'vozac@fitpack.test');
    await expect(page.getByRole('link', { name: 'Cenovnici' })).toHaveCount(0);
  });
});

test.describe('orders and subscriptions (admin)', () => {
  test('orders, subscriptions, change requests, payment and schedule settings render', async ({
    page,
  }) => {
    await staffLogin(page, 'admin@fitpack.test');
    await page.goto(`${URLS.admin}/orders`);
    await expect(page.getByRole('table', { name: 'Porudžbine' })).toBeVisible();
    const firstOrder = page.getByRole('table', { name: 'Porudžbine' }).getByRole('link').first();
    if (await firstOrder.count()) {
      await firstOrder.click();
      await expect(page.getByRole('heading', { name: /^Porudžbina FP-/ })).toBeVisible();
      await expect(page.getByRole('table', { name: 'Istorija porudžbine' })).toBeVisible();
    }
    await page.goto(`${URLS.admin}/subscriptions`);
    await expect(page.getByRole('table', { name: 'Pretplate' })).toBeVisible();
    await page.goto(`${URLS.admin}/change-requests`);
    await expect(page.getByRole('heading', { name: 'Zahtevi za izmenu' })).toBeVisible();
    await page.goto(`${URLS.admin}/payment-settings`);
    await expect(page.getByText('Razvojni pružalac plaćanja')).toBeVisible();
    await page.goto(`${URLS.admin}/kitchen-schedule`);
    await expect(page.getByRole('heading', { name: 'Rokovi za izmene' })).toBeVisible();
    await noHorizontalScroll(page);
  });
});
