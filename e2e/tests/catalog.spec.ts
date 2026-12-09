import { staffLogin } from './fixtures-auth';
import { expect, test, URLS } from './fixtures';

test.describe('catalog (admin)', () => {
  test('ingredient → supplier price → recipe draft → cost → approve', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Catalog editing is a desktop workflow');
    test.setTimeout(90_000);
    const id = Date.now().toString(36).toUpperCase();
    const name = `E2E Brokoli ${id}`;
    const sku = `E2E-BROC-${id}`;
    await staffLogin(page, 'admin@fitpack.test');

    // 1. Ingredient, created in its own dialog
    await page.goto(`${URLS.admin}/ingredients`);
    await page.getByRole('button', { name: 'Nova namirnica' }).click();
    const create = page.getByRole('dialog', { name: 'Nova namirnica' });
    await create.getByLabel('Naziv', { exact: true }).fill(name);
    await create.getByLabel('Šifra (SKU)').fill(sku);
    await create.getByLabel('Kategorija', { exact: true }).selectOption({ label: 'Povrće' });
    await create.getByRole('button', { name: 'Dodaj namirnicu' }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(page.getByText('Nema ponuda')).toBeVisible();
    // Allergens start unreviewed (an empty list is not "allergen-free"): confirm explicitly,
    // otherwise recipe approval stays locked.
    await expect(page.getByText('Alergeni nisu provereni')).toBeVisible();
    await page.getByRole('button', { name: 'Proveri alergene' }).click();
    const allergens = page.getByRole('dialog', { name: `Alergeni: ${name}` });
    await allergens.getByLabel('Razlog izmene').fill('Deklaracija dobavljača');
    await allergens.getByRole('button', { name: 'Potvrdi: namirnica nema alergena' }).click();
    await expect(page.getByText('Bez alergena (potvrđeno)')).toBeVisible();

    // 2. Supplier offer with a price per kg (250 RSD/kg → 0.25 RSD/g), in a dialog
    await page.goto(`${URLS.admin}/suppliers`);
    await page.getByRole('link', { name: 'DEMO Zelena pijaca' }).click();
    await page.getByRole('button', { name: 'Dodaj namirnicu' }).click();
    const offer = page.getByRole('dialog', { name: 'Nova namirnica kod dobavljača' });
    await offer.getByLabel('Namirnica').selectOption({ label: `${name} · Povrće` });
    await offer.getByLabel('Količina u pakovanju').fill('1');
    await offer.getByLabel('Jedinica pakovanja').selectOption({ label: 'kg' });
    await offer.getByLabel('Cena pakovanja').fill('250');
    await offer.getByRole('button', { name: 'Dodaj ponudu' }).click();
    await expect(page.getByRole('row', { name: new RegExp(name) })).toContainText('250,00 RSD/kg');

    // 3. Recipe built in dialogs: 400 g for 2 servings + one 750 ml box per portion
    await page.goto(`${URLS.admin}/recipes`);
    await page.getByRole('button', { name: 'Novi recept' }).click();
    const newRecipe = page.getByRole('dialog', { name: 'Novi recept' });
    await newRecipe.getByLabel('Naziv', { exact: true }).fill(`E2E činija ${id}`);
    await newRecipe.getByRole('button', { name: 'Napravi recept' }).click();
    await expect(page).toHaveURL(/\/recipes\/.+\/versions\/.+/);

    await page
      .locator('section')
      .filter({ hasText: 'Tura, priprema i čuvanje' })
      .getByRole('button', { name: 'Izmeni' })
      .click();
    const batch = page.getByRole('dialog', { name: 'Tura, priprema i čuvanje' });
    await batch.getByLabel('Broj standardnih porcija').fill('2');
    await batch.getByRole('button', { name: 'Sačuvaj' }).click();
    await expect(batch).toBeHidden();

    await page.getByRole('button', { name: 'Dodaj namirnicu' }).click();
    const line = page.getByRole('dialog', { name: 'Dodaj namirnicu u recept' });
    await line.getByLabel('Pretraga namirnica').fill(name);
    await line.getByRole('option', { name: new RegExp(name) }).click();
    await line.getByLabel('Količina').fill('400');
    await line.getByRole('button', { name: 'Dodaj', exact: true }).click();
    await expect(line).toBeHidden();
    await expect(page.getByRole('list', { name: 'Namirnice recepta' })).toContainText(name);

    await page
      .getByRole('list', { name: 'Porcije' })
      .getByRole('button', { name: 'Izmeni' })
      .click();
    const portion = page.getByRole('dialog', { name: 'Standardna porcija' });
    await portion.getByRole('button', { name: 'Dodaj ambalažu' }).click();
    await portion
      .getByLabel('Ambalaža', { exact: true })
      .selectOption({ label: 'Kraft posuda 750 ml' });
    await portion.getByRole('button', { name: 'Sačuvaj' }).click();
    await expect(portion).toBeHidden();

    await page.getByRole('button', { name: 'Dodaj korak' }).click();
    const step = page.getByRole('dialog', { name: 'Korak 1' });
    await step.getByLabel('Šta se radi').fill('Brokoli blanširati 3 minuta.');
    await step.getByRole('button', { name: 'Dodaj korak' }).click();
    await expect(page.getByRole('list', { name: 'Koraci pripreme' })).toContainText('blanširati');

    // 4. Live cost: 400 g × 0.25 = 100.00 / 2 = 50.00 + 24.50 packaging = 74.50 RSD
    const cost = page.locator('section').filter({ hasText: 'Trošak materijala' });
    await expect(cost.getByText('74,50 RSD')).toBeVisible();
    await expect(cost.getByText('Potpun')).toBeVisible();

    // 5. Review and approve with the checklist (in a dialog)
    await page.getByRole('button', { name: 'Pošalji na pregled' }).click();
    await page.getByRole('button', { name: 'Odobri…' }).click();
    const approve = page.getByRole('dialog', { name: /Odobravanje/ });
    const checklist = approve.getByRole('checkbox');
    await expect(checklist).toHaveCount(4);
    for (const box of await checklist.all()) await box.check();
    await approve.getByRole('button', { name: 'Odobri verziju' }).click();
    await expect(page.getByText('Verzija je zaključana')).toBeVisible();
    await expect(cost.getByText(/Odobreno:\s*74,50 RSD/)).toBeVisible();
  });
});
