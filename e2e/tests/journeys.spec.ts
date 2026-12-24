import { bodyBackground, DARK_BG, expect, test, URLS } from './fixtures';
import { API, dismissCookieNotice, latestMail, staffLogin, uniqueEmail } from './fixtures-auth';

test.describe('customer journey', () => {
  test('register → verify by code → log in → onboarding profile and serviceable address', async ({
    page,
    request,
  }) => {
    // The whole way from registration to a paid plan: more screens than the default time allows.
    test.slow();
    const email = uniqueEmail('kupac');
    const password = 'e2e-password-123';

    // ADR 043: the package picked on the website's price page is filled in after sign-up.
    const programs = (await (await request.get(`${API}/public/programs`)).json()) as Array<{
      id: string;
      name: string;
    }>;
    const fish = programs.find((p) => p.name === 'Riblje')!.id;
    await page.goto(
      `${URLS.app}/register?ishrana=${fish}&pol=m&kcal=2600&paket=parcijalni&dana=15`,
    );
    await dismissCookieNotice(page);
    await page.getByLabel('Ime (opciono)').fill('Ana');
    await page.getByLabel('E-pošta').fill(email);
    await page.getByLabel('Lozinka').fill(password);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Napravi nalog' }).click();

    await expect(page.getByRole('heading', { name: 'Potvrdite e-poštu' })).toBeVisible();
    const mail = await latestMail(request, email);
    const code = /kod (\d{6})/.exec(mail.text ?? '')?.[1];
    expect(code).toBeTruthy();
    await page.getByLabel('Kod iz poruke').fill(code!);
    await page.getByRole('button', { name: 'Potvrdi' }).click();
    await expect(page.getByRole('heading', { name: 'E-pošta je potvrđena' })).toBeVisible();

    await page.getByRole('link', { name: 'Nastavi' }).click();
    await expect(page).toHaveURL(/\/login/);
    // Interact only after hydration (dev servers compile pages on first request).
    await page.waitForLoadState('networkidle');
    await page.getByLabel('E-pošta').fill(email);
    await page.getByLabel('Lozinka').fill(password);
    await page.getByRole('button', { name: 'Prijavi se' }).click();

    await expect(page).toHaveURL(/\/onboarding$/);
    // Onboarding: one short question per screen, back/continue pinned at the bottom.
    const next = (name = 'Nastavi') => page.getByRole('button', { name, exact: true }).click();
    const heading = (name: string) => expect(page.getByRole('heading', { name })).toBeVisible();
    await heading('Kako da vas zovemo?');
    await page.getByLabel('Ime').fill('Ana');
    await next();
    // Body questions for a calorie estimate are optional.
    await heading('Ana, želite li preporuku kalorija?');
    await page.getByRole('radio', { name: /Preskoči, biram sam/ }).check();
    await next();
    await page.getByLabel('Telefon (opciono)').fill('064 123 4567');
    await next();
    // Going back shows the earlier answer; the finished part stays finished.
    await heading('U kom gradu želite dostavu?');
    await page.getByRole('button', { name: 'Nazad', exact: true }).click();
    await expect(page.getByLabel('Telefon (opciono)')).toHaveValue(/64 ?123 ?4567$/);
    await next();

    // ADR 034: the city first; the address must be in it.
    await heading('U kom gradu želite dostavu?');
    await page.getByRole('radio', { name: /^Kragujevac/ }).check();
    await next();
    await heading('Označite gde dostavljamo');
    // The answer of the address search is fixed; the rest of the way is real.
    await page.route('**/v1/public/address-search*', async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        status: 200,
        contentType: 'application/json',
        json: [
          {
            street: 'Kralja Petra I',
            houseNumber: '12',
            postalCode: '34000',
            district: null,
            lat: 44.0128,
            lng: 20.9114,
          },
        ],
      });
    });
    await page.getByLabel('Ulica i broj').fill('kralja petra 12');
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Našli smo: Kralja Petra I 12/)).toBeVisible();
    // Pan with the keyboard (also proves the map is keyboard-operable).
    const map = page.getByLabel('Mapa za izbor lokacije').locator('.leaflet-container');
    await expect(map).toBeVisible();
    await map.focus();
    await page.keyboard.press('ArrowUp');
    // The pan ends first: a new place is checked again, and "Nastavi" waits for the answer.
    await expect(map.locator('.leaflet-map-pane')).not.toHaveClass(/leaflet-pan-anim/);
    await expect(page.getByText(/Dostavljamo na ovu lokaciju/)).toBeVisible();
    await next();
    await expect(page.getByLabel('Ulica')).toHaveValue('Kralja Petra I');
    await expect(page.getByLabel('Broj', { exact: true })).toHaveValue('12');
    await next();
    await next('Sačuvaj adresu');

    // Phase 3: food profile, meal plan, delivery and the server quote.
    await heading('Koju ishranu želite?');
    for (const name of ['Visokoproteinsko', 'Riblje', 'Vegansko', 'Vegetarijansko', 'Keto'])
      await expect(page.getByRole('radio', { name: new RegExp(`^${name}`) })).toBeVisible();
    await expect(page.getByRole('radio', { name: /^Riblje/ })).toBeChecked();
    await page.getByRole('radio', { name: /^Raznovrsno/ }).check();
    await next();
    await heading('Ima li nešto što ne jedete?');
    // Picture tiles stand for real catalog ingredients; tapping toggles the exclusion.
    await page.getByRole('button', { name: /^Povrće/ }).click();
    const garlic = page.getByRole('checkbox', { name: 'Beli luk' });
    await garlic.check();
    await expect(page.getByText(/Isključeno: 1/)).toBeVisible();
    await garlic.uncheck();
    await next('Jedem sve');
    await heading('Imate li alergiju na hranu?');
    await page.getByRole('radio', { name: /Nemam alergije na hranu/ }).check();
    await next();
    // ADR 038: a partial package is two meals of three and a snack; then the calorie level.
    await heading('Koliko obroka želite dnevno?');
    await expect(page.getByRole('radio', { name: /^Parcijalni paket/ })).toBeChecked();
    await page.getByRole('radio', { name: /^Parcijalni paket/ }).check();
    await next();
    await heading('Koja dva obroka želite?');
    await page.getByRole('checkbox', { name: 'Doručak' }).check();
    await expect(page.getByRole('button', { name: 'Nastavi', exact: true })).toBeDisabled();
    await page.getByRole('checkbox', { name: 'Ručak', exact: true }).check();
    await next();
    await heading('Koji paket vam odgovara?');
    await expect(page.getByRole('radio', { name: 'Za muškarce' })).toBeChecked();
    await expect(page.getByRole('radio', { name: /^FitPower · 2600 kcal/ })).toBeChecked();
    await page.getByRole('radio', { name: 'Za žene' }).check();
    await expect(page.getByRole('radio', { name: /^FitLight · 1300 kcal/ })).toBeVisible();
    await page.getByRole('radio', { name: 'Za muškarce' }).check();
    await expect(page.getByRole('radio', { name: /^FitLight · 1300 kcal/ })).toHaveCount(0);
    await expect(page.getByRole('radio', { name: /^FitMax · 3000 kcal.*gojenje/ })).toBeVisible();
    await page.getByRole('radio', { name: /^FitBalance · 2000 kcal.*Proteini/ }).check();
    await next();
    // With one delivery mode the question is left out (ADR 044).
    const mode = page.getByRole('heading', { name: 'Kako da vam dostavljamo?' });
    await expect(mode.or(page.getByRole('radio', { name: /18:00–20:00/ }))).toBeVisible();
    if (await mode.isVisible()) {
      await page.getByRole('radio', { name: /Jedna dostava dnevno/ }).check();
      await next();
    }
    await page.getByRole('radio', { name: /18:00–20:00/ }).check();
    await next();
    await heading('Koliko dugo?');
    // Five choices in three groups: a test day, one week and three weeks, both ± weekends.
    await expect(page.getByRole('radio')).toHaveCount(5);
    await expect(
      page.getByRole('group', { name: /^Test obrok/ }).getByRole('radio', { name: /^1 dan/ }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('group', { name: /^Nedeljna pretplata/ })
        .getByRole('radio', { name: /^Sa vikendom/ }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('group', { name: /^Tronedeljna pretplata/ })
        .getByRole('radio', { name: /^Bez vikenda/ }),
    ).toBeChecked();
    await next('Izračunaj ponudu');
    await expect(page.getByRole('heading', { name: 'Pregled i cena' })).toBeVisible();
    await expect(page.getByText('Ukupno')).toBeVisible();
    await expect(page.getByText(/45 obroka u 15 dana/)).toBeVisible();
    await expect(
      page.getByText(/Sledeći period plaća se po ceni važećoj u trenutku obnove/),
    ).toBeVisible();
    // Leaving asks first; everything finished so far is saved on the server.
    await page.getByRole('button', { name: 'Prekini podešavanje' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Prekinuti podešavanje?' })).toBeVisible();
    await page.getByRole('button', { name: 'Nastavi podešavanje' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: 'Potvrdi i plati' }).click();

    // Phase 4: checkout → development payment → server-confirmed order → calendar.
    await expect(page).toHaveURL(/\/checkout\?quote=/);
    await page.getByRole('radio', { name: /Platna kartica/ }).check();
    await page.getByRole('checkbox', { name: /Prihvatam uslove prodaje/ }).check();
    await page.getByRole('button', { name: 'Nastavi na plaćanje' }).click();
    await expect(page.getByText('Razvojna simulacija plaćanja')).toBeVisible();
    await page.getByRole('button', { name: 'Simuliraj uspešno plaćanje' }).click();
    await expect(page.getByRole('heading', { name: /je potvrđena/ })).toBeVisible();
    await page.getByRole('link', { name: 'Otvori kalendar' }).click();

    await expect(page.getByRole('heading', { name: 'Kalendar', exact: true })).toBeVisible();
    await expect(page.getByText(/Pred vama 15 dana/)).toBeVisible();
    await page.getByRole('button', { name: 'Izaberi obroke' }).first().click();
    const lunch = page.getByRole('group', { name: /^Ručak · biraš 1 od/ });
    await expect(lunch).toBeVisible();
    // The choice is saved on the server first; the radio then reflects the saved value.
    const other = lunch.getByRole('radio', { checked: false, disabled: false }).first();
    const name = await other.getAttribute('value');
    await other.click();
    await expect(lunch.locator(`input[value="${name}"]`)).toBeChecked();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);

    await page.goto(`${URLS.app}/dashboard`);
    await expect(page.getByRole('heading', { name: 'Zdravo, Ana!' })).toBeVisible();
    await expect(page.getByText('Sledeći rok za izmene')).toBeVisible();
  });
});

test.describe('nutrition profile', () => {
  test('body questions → daily targets → recommended package → progress page', async ({ page }) => {
    const email = uniqueEmail('telo');
    const password = 'e2e-password-123';
    const headers = { 'x-fp-client': 'web', origin: URLS.app };
    await page.request.post(`${API}/auth/register`, {
      headers,
      data: { email, password, acceptTerms: true },
    });
    const code = /kod (\d{6})/.exec((await latestMail(page.request, email)).text ?? '')?.[1];
    await page.request.post(`${API}/auth/verify-email`, { headers, data: { email, code } });
    await page.request.post(`${API}/auth/login`, { headers, data: { email, password } });

    const next = (name = 'Nastavi') => page.getByRole('button', { name, exact: true }).click();
    const heading = (name: string) => expect(page.getByRole('heading', { name })).toBeVisible();
    await page.goto(`${URLS.app}/onboarding`);
    await dismissCookieNotice(page);
    await page.getByLabel('Ime').fill('Marko');
    await next();
    await page.getByRole('radio', { name: /Da, izračunajte mi/ }).check();
    // Consent is required before any body data is asked for.
    await expect(page.getByRole('button', { name: 'Nastavi', exact: true })).toBeDisabled();
    await page.getByRole('checkbox', { name: /Saglasan/ }).check();
    await next();
    await page.getByRole('radio', { name: 'Muško' }).check();
    await next();
    await page.getByLabel('Datum rođenja').fill('1994-05-17');
    await next();
    await page.getByLabel('Visina').fill('182');
    await next();
    await page.getByLabel('Težina').fill('86,5');
    await next();
    await page.getByRole('radio', { name: /Uglavnom sedim/ }).check();
    await next();
    await page.getByRole('radio', { name: '3', exact: true }).check();
    await next();
    await page.getByRole('radio', { name: /Teretana/ }).check();
    await next();
    await page.getByRole('radio', { name: /smršam/ }).check();
    await next('Izračunaj');
    await heading('Ovo vam treba dnevno');
    await expect(page.getByText('kcal dnevno').first()).toBeVisible();
    await expect(page.getByText('Proteini')).toBeVisible();

    await page.goto(`${URLS.app}/progress`);
    await heading('Moji ciljevi');
    await page.getByLabel('Nova težina').fill('85,4');
    await page.getByRole('button', { name: 'Dodaj merenje' }).click();
    await expect(
      page.getByRole('table', { name: 'Istorija merenja' }).getByRole('row'),
    ).toHaveCount(3);

    // ADR 038: the packages for men, with the one for this body and goal marked and preselected.
    const put = async (step: string, data: object) =>
      expect(
        (await page.request.put(`${API}/me/onboarding/steps/${step}`, { headers, data })).ok(),
      ).toBe(true);
    const address = await page.request.post(`${API}/me/addresses`, {
      headers,
      data: {
        street: 'Kralja Petra I',
        houseNumber: '12',
        locationSource: 'USER_PINNED',
        lat: 44.0128,
        lng: 20.9114,
      },
    });
    await put('profile', { displayName: 'Marko' });
    await put('address', { addressId: (await address.json()).id });
    await put('preferences', { programId: null, excludedIngredients: [] });
    await put('allergens', {
      declaration: 'NONE',
      allergenCodes: [],
      acceptAllergenPolicy: false,
    });
    await page.goto(`${URLS.app}/onboarding`);
    await page.getByRole('radio', { name: /^Celodnevni paket/ }).check();
    await next();
    await heading('Koji paket vam odgovara?');
    await expect(page.getByRole('radio')).toHaveCount(4);
    await expect(
      page.getByRole('radio', { name: /Preporuka za vas.*Za mršavljenje/ }),
    ).toBeChecked();
    await expect(
      page.getByRole('radio', { name: /^FitMax · 3000 kcal.*Za gojenje/ }),
    ).toBeVisible();
  });
});

test.describe('household', () => {
  test('add a person, switch to them and set up their plan', async ({ page }) => {
    const email = uniqueEmail('domacinstvo');
    const password = 'e2e-password-123';
    const headers = { 'x-fp-client': 'web', origin: URLS.app };
    await page.request.post(`${API}/auth/register`, {
      headers,
      data: { email, password, acceptTerms: true, displayName: 'Marko' },
    });
    const code = /kod (\d{6})/.exec((await latestMail(page.request, email)).text ?? '')?.[1];
    await page.request.post(`${API}/auth/verify-email`, { headers, data: { email, code } });
    await page.request.post(`${API}/auth/login`, { headers, data: { email, password } });

    await page.goto(`${URLS.app}/household`);
    await dismissCookieNotice(page);
    await expect(page.getByRole('heading', { name: 'Domaćinstvo', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Dodaj osobu' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nova osoba u domaćinstvu' });
    await dialog.getByLabel('Ime', { exact: true }).fill('Ana');
    await dialog.getByLabel('Ko je to? (opciono)').fill('Partnerka');
    await dialog.getByRole('button', { name: 'Sačuvaj' }).click();
    await expect(page.getByText('Partnerka')).toBeVisible();

    // The switcher appears on the other pages; plan setup happens for Ana.
    await page
      .locator('li')
      .filter({ hasText: 'Partnerka' })
      .getByRole('button', { name: 'Podesi plan' })
      .click();
    await expect(page.getByText('Plan za: Ana').filter({ visible: true })).toBeVisible();
    await page.goto(`${URLS.app}/dashboard`);
    const switcher = page.getByRole('navigation', { name: 'Prikaz za osobu' });
    await expect(switcher.getByRole('button', { name: 'Ana' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await switcher.getByRole('button', { name: /Marko/ }).click();
    await expect(page.getByRole('heading', { name: 'Zdravo, Marko!' })).toBeVisible();
  });

  test('a person takes over their own profile from an invite', async ({ page }) => {
    const email = uniqueEmail('vlasnik');
    const saraEmail = uniqueEmail('sara');
    const password = 'e2e-password-123';
    const headers = { 'x-fp-client': 'web', origin: URLS.app };
    await page.request.post(`${API}/auth/register`, {
      headers,
      data: { email, password, acceptTerms: true, displayName: 'Marko' },
    });
    const code = /kod (\d{6})/.exec((await latestMail(page.request, email)).text ?? '')?.[1];
    await page.request.post(`${API}/auth/verify-email`, { headers, data: { email, code } });
    await page.request.post(`${API}/auth/login`, { headers, data: { email, password } });

    await page.goto(`${URLS.app}/household`);
    await dismissCookieNotice(page);
    await page.getByRole('button', { name: 'Dodaj osobu' }).click();
    const add = page.getByRole('dialog', { name: 'Nova osoba u domaćinstvu' });
    await add.getByLabel('Ime', { exact: true }).fill('Sara');
    // Marko has no address yet, so it can not be copied.
    await expect(add.getByRole('checkbox', { name: /Adresa dostave/ })).toBeDisabled();
    await add.getByRole('button', { name: 'Sačuvaj' }).click();

    const card = page.locator('li').filter({ hasText: 'Sara' });
    await card.getByRole('button', { name: 'Pozovi da preuzme profil' }).click();
    const invite = page.getByRole('dialog', { name: 'Pozovi Sara da preuzme profil' });
    await invite.getByLabel('E-pošta te osobe').fill(saraEmail);
    await invite.getByRole('button', { name: 'Pošalji poziv' }).click();
    await expect(card.getByText(`poslat na ${saraEmail}`)).toBeVisible();

    // Sara opens the link on the same computer, where Marko is still signed in.
    const mail = await latestMail(page.request, saraEmail);
    const token = /token=([A-Za-z0-9_%-]+)/.exec(mail.text ?? '')?.[1];
    await page.goto(`${URLS.app}/household-claim?token=${token}`);
    await expect(page.getByRole('heading', { name: 'Zdravo, Sara!' })).toBeVisible();
    await expect(page.getByText(`Na ovom uređaju je prijavljen ${email}`)).toBeVisible();
    await page.getByLabel('Lozinka', { exact: true }).fill('sara-password-123');
    await page.getByLabel('Ponovite lozinku').fill('sara-password-123');
    await page.getByLabel(/Prihvatam/).check();
    await page.getByRole('button', { name: 'Preuzmi profil' }).click();

    await expect(page.getByText('Profil je vaš.')).toBeVisible();
    await expect(page.getByLabel('E-pošta')).toHaveValue(saraEmail);
    await page.getByLabel('Lozinka').fill('sara-password-123');
    await page.getByRole('button', { name: 'Prijavi se' }).click();
    await expect(page).not.toHaveURL(/\/login/);
    const me = await page.request.get(`${API}/me`, { headers });
    expect((await me.json()).email).toBe(saraEmail);
  });
});

test.describe('profile', () => {
  test('settings grouped like the phone app, with search and one page per section', async ({
    page,
  }) => {
    const email = uniqueEmail('profil');
    const password = 'e2e-password-123';
    const headers = { 'x-fp-client': 'web', origin: URLS.app };
    await page.request.post(`${API}/auth/register`, {
      headers,
      data: { email, password, acceptTerms: true, displayName: 'Jelena' },
    });
    const code = /kod (\d{6})/.exec((await latestMail(page.request, email)).text ?? '')?.[1];
    await page.request.post(`${API}/auth/verify-email`, { headers, data: { email, code } });
    await page.request.post(`${API}/auth/login`, { headers, data: { email, password } });

    await page.goto(`${URLS.app}/profile`);
    await dismissCookieNotice(page);
    await expect(page.getByRole('heading', { name: 'Jelena', level: 1 })).toBeVisible();
    for (const group of ['Nalog', 'Ishrana i domaćinstvo', 'Plan i plaćanja', 'Aplikacija']) {
      await expect(page.getByRole('region', { name: group })).toBeVisible();
    }
    // Search ignores diacritics.
    await page.getByRole('searchbox', { name: 'Pretraži podešavanja' }).fill('sifra');
    await page.getByRole('link', { name: /Lozinka i bezbednost/ }).click();
    await expect(
      page.getByRole('heading', { name: 'Lozinka i bezbednost', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Prijavljeni uređaji')).toBeVisible();

    await page.getByRole('link', { name: 'Profil', exact: true }).first().click();
    await page.getByRole('link', { name: /Izgled/ }).click();
    await page.getByRole('radio', { name: 'Tamna' }).check();
    // The dark theme is neutral black now (ADR 022).
    expect(await bodyBackground(page)).toBe(DARK_BG);
    expect(DARK_BG).toBe('rgb(0, 0, 0)');
    await page.getByRole('radio', { name: 'Sistemska' }).check();
  });
});

test.describe('staff console', () => {
  test('super admin sees all modules and can invite a staff member', async ({ page, request }) => {
    await staffLogin(page, 'admin@fitpack.test');
    const status = page.getByRole('region', { name: 'Status sistema' });
    await expect(status.getByText('Baza podataka (PostgreSQL)')).toBeVisible();
    await expect(page.getByText('Aktivne zone dostave')).toBeVisible();

    await page.goto(`${URLS.admin}/staff`);
    const email = uniqueEmail('kuvar');
    await page.getByRole('button', { name: 'Dodaj zaposlenog' }).click();
    const invite = page.getByRole('dialog', { name: 'Novi zaposleni' });
    await invite.getByLabel('E-pošta').fill(email);
    await invite.getByLabel('Kuvar').check();
    await invite.getByRole('button', { name: 'Pošalji poziv' }).click();
    await expect(page.getByText(`Poziv je poslat na ${email}.`)).toBeVisible();
    await expect(page.getByRole('cell', { name: new RegExp(email) })).toBeVisible();
    // Quick search narrows the table to the new member.
    await page.getByRole('searchbox', { name: 'Pretraga zaposlenih' }).fill(email);
    await expect(page.getByText(/^Prikazano 1 od \d+$/)).toBeVisible();

    const mail = await latestMail(request, email);
    expect(mail.text).toContain('/accept-invite?token=');
  });

  test('support staff only see modules their role allows', async ({ page, isMobile }) => {
    await staffLogin(page, 'podrska@fitpack.test');
    if (isMobile) {
      await page.getByRole('button', { name: 'Meni' }).click();
      const drawer = page.getByRole('dialog', { name: 'Moduli' });
      await expect(drawer.getByRole('tab', { name: 'Kupci' })).toBeVisible();
      await drawer.getByRole('tab', { name: 'Sistem' }).click();
      const sub = drawer.getByRole('navigation', { name: 'Sistem' });
      await expect(sub.getByRole('link', { name: 'Zahtevi za privatnost' })).toBeVisible();
      await expect(sub.getByRole('link', { name: 'Zaposleni' })).toHaveCount(0);
      await expect(sub.getByRole('link', { name: 'Revizioni trag' })).toHaveCount(0);
      return;
    }
    // Rail of categories; the active category's pages are in the panel next to it.
    const rail = page.getByRole('navigation', { name: 'Moduli' });
    await expect(rail.getByRole('link', { name: 'Kupci' })).toBeVisible();
    await rail.getByRole('link', { name: 'Sistem' }).click();
    const sub = page.getByRole('navigation', { name: 'Sistem' });
    await expect(sub.getByRole('link', { name: 'Zahtevi za privatnost' })).toBeVisible();
    await expect(sub.getByRole('link', { name: 'Zaposleni' })).toHaveCount(0);
    await expect(sub.getByRole('link', { name: 'Revizioni trag' })).toHaveCount(0);
  });

  test('theme modal previews and applies light, dark and system', async ({ page }) => {
    await staffLogin(page, 'admin@fitpack.test');
    await page.getByRole('button', { name: /^Tema/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Izgled aplikacije' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('radio', { name: 'Tamna' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: /^Tema/ }).click();
    await page.getByRole('dialog').getByRole('radio', { name: 'Sistemska' }).check();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
  });
});
