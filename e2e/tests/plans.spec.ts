import type { Page } from '@playwright/test';
import { staffLogin } from './fixtures-auth';
import { expect, test, URLS } from './fixtures';

const noHorizontalScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

test.describe('public prices and menu (website)', () => {
  test('plans show published gross prices; the old prices address leads there', async ({
    page,
  }) => {
    await page.goto(`${URLS.website}/pricing`);
    await expect(
      page.getByRole('heading', { level: 1, name: /Planovi i cene — Kragujevac/ }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/meal-plans$/);
    await page.waitForLoadState('networkidle');
    const group = (name: string) => page.getByRole('region', { name, exact: true });
    await expect(group('Jednodnevni paket').getByRole('link')).toHaveCount(1);
    await expect(group('Tronedeljni paket').getByRole('link')).toHaveCount(2);
    const weekly = group('Nedeljni paket');
    await expect(weekly.getByRole('link', { name: /Bez vikenda.*RSD/ })).toBeVisible();
    await expect(weekly.getByRole('link', { name: /Sa vikendom.*RSD/ })).toHaveAttribute(
      'href',
      /\/register/,
    );
    // A longer package shows what it saves against separate days.
    await expect(weekly.getByRole('link', { name: /Bez vikenda/ })).toContainText(/−\d+%.*Štediš/s);
    // Prices follow the calorie level (ADR 038), the diet's price group (ADR 040) and the package.
    const changes = async (action: () => Promise<unknown>) => {
      const before = await weekly.innerText();
      await action();
      await expect(weekly).not.toHaveText(before, { useInnerText: true });
    };
    await expect(page.getByRole('option', { name: /^FitMax/ })).toHaveCount(0);
    await page.getByText('Muškarci', { exact: true }).click();
    await changes(() =>
      page.getByLabel('Kalorije dnevno').selectOption({ label: 'FitMax · 3000 kcal' }),
    );
    await changes(() => page.getByText('Keto', { exact: true }).click());
    await changes(() => page.getByText(/^Želim parcijalni paket/).click());
    await expect(weekly).toContainText('Dva obroka i užina');
    await expect(weekly.getByRole('link', { name: /Sa vikendom/ })).toHaveAttribute(
      'href',
      /pol=m&kcal=3000&paket=parcijalni&dana=7/,
    );
    await noHorizontalScroll(page);
  });

  test('meal plans: a closed delivery note stays closed', async ({ page }) => {
    await page.goto(`${URLS.website}/meal-plans`);
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { level: 1, name: /Planovi i cene/ })).toBeVisible();
    const note = page.getByRole('status').filter({ hasText: 'Kako dostavljamo' });
    await note.getByRole('button', { name: 'Zatvori' }).click();
    await expect(note).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Nedeljni paket', exact: true })).toBeVisible();
    await expect(note).toHaveCount(0);
    await noHorizontalScroll(page);
  });

  test('how it works shows five steps and leads to the menu', async ({ page }) => {
    await page.goto(`${URLS.website}/how-it-works`);
    await expect(page.getByRole('heading', { level: 1, name: 'Kako funkcioniše' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(5);
    await noHorizontalScroll(page);
    await page.getByRole('link', { name: 'Pogledaj meni' }).click();
    await expect(page).toHaveURL(/\/weekly-menu$/);
  });

  test('allergens: marked ones leave fewer dishes, the policy stays below', async ({ page }) => {
    await page.goto(`${URLS.website}/allergens`);
    await page.waitForLoadState('networkidle');
    const check = page.getByRole('region', { name: 'Šta ne smeš da jedeš?' });
    const count = async () => Number(await check.getByRole('status').locator('strong').innerText());
    const all = await count();
    await check.getByRole('button', { name: 'mleko' }).click();
    await expect.poll(count).toBeLessThan(all);
    await check.getByRole('button', { name: 'Poništi izbor' }).click();
    await expect.poll(count).toBe(all);
    await expect(page.getByText('ne potvrda da je jelo bezbedno')).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Kako postupamo sa alergenima' }).getByText(/^Verzija/),
    ).toBeVisible();
    await noHorizontalScroll(page);
  });

  test('food safety shows the published sections and leads to the allergens', async ({ page }) => {
    await page.goto(`${URLS.website}/food-safety`);
    await expect(page.getByRole('heading', { level: 1, name: 'Hrana i bezbednost' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Sledljivost' })).toBeVisible();
    await noHorizontalScroll(page);
    await page.getByRole('link', { name: 'Proveri alergene' }).click();
    await expect(page).toHaveURL(/\/allergens$/);
  });

  test('delivery areas: the map says whether we deliver under the pin', async ({ page }) => {
    await page.goto(`${URLS.website}/delivery-areas`);
    await expect(page.getByText('Dostavljamo na ovu lokaciju')).toBeVisible();
    const map = page.getByRole('group', { name: 'Mapa zona dostave' });
    // The seeded database has one zone; `pnpm db:delivery` adds the outer one with a surcharge.
    await expect(map.locator('.fp-zone:not(.fp-zone-extra)')).toHaveCount(1);
    if (await map.locator('.fp-zone-extra').count())
      await expect(page.getByText('Preko 5 km: cena može biti veća')).toBeVisible();
    await noHorizontalScroll(page);
    // The map also moves with the arrow keys.
    await map.locator('.leaflet-container').focus();
    await expect(async () => {
      await page.keyboard.press('ArrowUp');
      await expect(page.getByText('Ovde još ne dostavljamo')).toBeVisible({ timeout: 700 });
    }).toPass();
    await expect(page.getByRole('link', { name: 'Javi nam gde da dođemo' })).toBeVisible();
  });

  test('delivery areas: a typed address moves the map', async ({ page }) => {
    let areas = 0;
    await page.route('**/v1/public/address-search*', async (route) => {
      areas += 1;
      const response = await route.fetch();
      const far = { street: 'Daleka', houseNumber: '1', postalCode: null, district: null };
      await route.fulfill({
        response,
        status: 200,
        contentType: 'application/json',
        json: areas === 1 ? [] : [{ ...far, lat: 43.2, lng: 21.9 }],
      });
    });
    await page.goto(`${URLS.website}/delivery-areas`);
    await expect(page.getByText('Dostavljamo na ovu lokaciju')).toBeVisible();
    await page.getByLabel('Ulica i broj').fill('nema je');
    await page.getByRole('button', { name: 'Pronađi' }).click();
    await expect(page.getByText(/Nismo našli tu adresu/)).toBeVisible();
    await page.getByLabel('Ulica i broj').fill('Daleka 1');
    await page.getByRole('button', { name: 'Pronađi' }).click();
    await expect(page.getByText(/Našli smo: Daleka 1/)).toBeVisible();
    await expect(page.getByText('Ovde još ne dostavljamo')).toBeVisible();
    await noHorizontalScroll(page);
  });

  test('questions: search ignores Serbian letters and an answer opens', async ({ page }) => {
    await page.goto(`${URLS.website}/faq`);
    await page.waitForLoadState('networkidle');
    const search = page.getByRole('searchbox', { name: 'Pretraži pitanja' });
    await search.fill('placanje');
    await expect(page.getByRole('region', { name: 'Plaćanje', exact: true })).toBeVisible();
    // Exact: the cookie notice is a region with "privatnost" in its name.
    await expect(page.getByRole('region', { name: 'Privatnost', exact: true })).toHaveCount(0);
    await page.getByText('Kako mogu da platim?').click();
    await expect(page.getByText(/^Karticom ili IPS-om/)).toBeVisible();
    await search.fill('xyzxyz');
    await expect(page.getByText('Nema pitanja za ovu pretragu.')).toBeVisible();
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
    await expect(page.getByRole('heading', { name: 'Unakrsni kontakt' })).toBeVisible();
    await expect(page.getByText('Bez potvrđene kontrole').first()).toBeVisible();
    await page.goto(`${URLS.admin}/delivery-settings/windows`);
    await expect(page.getByRole('table', { name: 'Periodi i termini dostave' })).toBeVisible();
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

  test('create and edit open in a dialog, from the button next to the title', async ({ page }) => {
    await staffLogin(page, 'admin@fitpack.test');
    for (const [path, button, title] of [
      ['content/faq', 'Novo pitanje', 'Novo pitanje'],
      ['packages', 'Novi paket', 'Novi paket'],
      ['drivers/vehicles', 'Novo vozilo', 'Novo vozilo'],
      ['settings/kitchens', 'Nova kuhinja', 'Nova kuhinja'],
      ['costs', 'Nove pretpostavke', 'Nove pretpostavke'],
    ] as const) {
      await page.goto(`${URLS.admin}/${path}`);
      // The slot on the right of the title (`PageHeader`).
      await page
        .locator('[data-page-actions]')
        .getByRole('button', { name: button, exact: true })
        .click();
      const dialog = page.getByRole('dialog', { name: title });
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Otkaži' }).click();
      await expect(dialog).toBeHidden();
    }
    // A whole round trip: create, edit and delete a question.
    const question = `E2E pitanje ${Date.now().toString(36)}?`;
    await page.goto(`${URLS.admin}/content/faq`);
    await page.getByRole('button', { name: 'Novo pitanje' }).click();
    const form = page.getByRole('dialog', { name: 'Novo pitanje' });
    await form.getByLabel('Pitanje').fill(question);
    await form.getByLabel('Odgovor').fill('Privremeni odgovor.');
    await form.getByRole('button', { name: 'Sačuvaj' }).click();
    const row = page.getByRole('row', { name: new RegExp(question.slice(0, -1)) });
    await expect(row).toContainText('Nacrt');
    await row.getByRole('button', { name: 'Uredi' }).click();
    const edit = page.getByRole('dialog', { name: 'Uredi pitanje' });
    await expect(edit.getByLabel('Odgovor')).toHaveValue('Privremeni odgovor.');
    await edit.getByRole('button', { name: 'Otkaži' }).click();
    await row.getByRole('button', { name: 'Obriši' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Obriši' }).click();
    await expect(row).toHaveCount(0);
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
