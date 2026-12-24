import { expect, LIGHT_ACCENT, test, toRgb, URLS } from './fixtures';
import { dismissCookieNotice } from './fixtures-auth';

test.describe('website', () => {
  test('renders the home page with styled, accessible primary actions', async ({ page }) => {
    await page.goto(URLS.website);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const cta = page.getByRole('main').getByRole('link', { name: 'Izaberi paket' });
    await expect(cta).toBeVisible();
    // Accent fill is the exact brand green with whichever text color reaches 4.5:1.
    const colors = await cta.evaluate((el) => {
      const style = getComputedStyle(el);
      return { bg: style.backgroundColor, fg: style.color };
    });
    expect(colors).toEqual({ bg: toRgb(LIGHT_ACCENT.solid), fg: toRgb(LIGHT_ACCENT.onSolid) });
    await expect(page.getByText('Uskoro na App Store i Google Play prodavnicama.')).toBeVisible();
  });

  test('hero describes its example meal visual and never links to unpublished stores', async ({
    page,
  }) => {
    await page.goto(URLS.website);
    await expect(page.getByRole('img', { name: /^Primer obroka: .*kcal/ })).toBeVisible();
    // Store URLs are not configured in development: no buttons, no dead links.
    await expect(page.getByRole('link', { name: /App Store/ })).toHaveCount(0);
  });

  test('header: center links on desktop, menu button on phones', async ({ page, isMobile }) => {
    await page.goto(URLS.website);
    const desktopNav = page.getByRole('navigation', { name: 'Glavna navigacija', exact: true });
    if (!isMobile) {
      await expect(desktopNav.getByRole('link', { name: 'Planovi i cene' })).toBeVisible();
      return;
    }
    await expect(desktopNav).toBeHidden();
    const toggle = page.getByRole('button', { name: 'Otvori meni' });
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Zatvori meni' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    const mobileNav = page.getByRole('navigation', { name: 'Glavna navigacija (mobilna)' });
    await expect(mobileNav.getByRole('link', { name: 'Planovi i cene' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(mobileNav).toBeHidden();
  });

  test('home: dishes follow the diet, prices and delivery come from the published data', async ({
    page,
  }) => {
    await page.goto(URLS.website);
    await page.waitForLoadState('networkidle');
    const dishes = page.getByRole('region', { name: 'Šta se jede' });
    const titles = async () => (await dishes.locator('li h3').allTextContents()).join('|');
    const balanced = await titles();
    expect(balanced).not.toBe('');
    await dishes.getByText('Vegansko', { exact: true }).click();
    await expect.poll(titles).not.toBe(balanced);
    const compare = page.getByRole('table', { name: 'Kuvaš ili jedeš uz nas?' });
    await expect(compare.getByRole('columnheader')).toHaveText([
      'Šta poredimo',
      'Kod kuće',
      'FitPack',
    ]);
    await expect(compare.getByRole('row')).toHaveCount(6);
    const packages = page.getByRole('region', { name: 'Koliko dana jedeš uz nas?' });
    const perDay = async () =>
      Number((await packages.locator('strong').textContent())!.replace(/\D/g, ''));
    const longest = await perDay();
    await packages.getByText('1 dan', { exact: true }).click();
    await expect.poll(perDay).toBeGreaterThan(longest);
    await expect(
      page.getByRole('region', { name: 'Jedna dostava, svi obroci' }).getByText(/^\d\d:00–/),
    ).not.toHaveCount(0);
  });

  test('home: the van delivers in the evening at 3 km and in the morning at 10 km', async ({
    page,
  }) => {
    await page.goto(URLS.website);
    await page.waitForLoadState('networkidle');
    const delivery = page.getByRole('region', { name: 'Jedna dostava, svi obroci' });
    const morning = delivery.getByRole('heading', { name: 'Ujutru' });
    /** Scrolls to a part of the scene and returns how much of the day is visible there. */
    const dayAt = (part: number) =>
      morning.evaluate((el, at) => {
        const day = el.parentElement!.parentElement!;
        const scene = day.parentElement!.parentElement!;
        const track = scene.parentElement!.parentElement!.getBoundingClientRect();
        window.scrollTo({
          top: window.scrollY + track.top + at * (track.height - window.innerHeight),
          behavior: 'instant',
        });
        return new Promise<number>((done) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => done(Number(getComputedStyle(day).opacity))),
          ),
        );
      }, part);
    const km = delivery.locator('foreignObject > div');
    const shownKm = () =>
      km.evaluate((el) => getComputedStyle(el).getPropertyValue('--fp-km').trim());
    await expect.poll(() => dayAt(0.3)).toBe(0);
    await expect.poll(shownKm).toBe('3');
    // Below the scale only the zone the van is in.
    const inner = delivery.locator('p', { hasText: 'Zona A (0–5 km)' });
    const outer = delivery.locator('p', { hasText: 'Zona B (5–10 km)' });
    await expect(inner).toHaveCSS('opacity', '1');
    await expect(outer).toHaveCSS('opacity', '0');
    await expect.poll(() => dayAt(0.9)).toBe(1);
    await expect.poll(shownKm).toBe('10');
    await expect(inner).toHaveCSS('opacity', '0');
    await expect(outer).toHaveCSS('opacity', '1');
    await expect(delivery.getByRole('link', { name: 'Proveri svoju adresu' })).toBeVisible();
    // With reduced motion both parts of the day simply stand next to each other.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(() => dayAt(0)).toBe(1);
    await expect(delivery.getByText(/^\d\d:00–/).first()).toBeVisible();
  });

  test('home: the phone shows the screen of the chosen app feature', async ({ page }) => {
    await page.goto(URLS.website);
    await page.waitForLoadState('networkidle');
    const app = page.getByRole('region', { name: /ti je u džepu/ });
    await app.getByRole('button', { name: /Znaš kad stiže/ }).click();
    await expect(app.getByRole('img', { name: /ekran: Znaš kad stiže/ })).toContainText('Na putu');
    await app.getByRole('button', { name: /Biraš jela/ }).click();
    await expect(app.getByRole('img', { name: /ekran: Biraš jela/ })).toContainText('Meni');
    for (const store of ['App Store', 'Google Play'])
      await expect(app.getByLabel(new RegExp(`${store} — uskoro|na ${store}`))).toBeVisible();
  });

  test('contact form: checks the fields, sends the message and confirms it', async ({ page }) => {
    // Answered here: a real message would land in the support inbox of the running API.
    let sent: Record<string, string> | null = null;
    await page.route('**/v1/public/contact', async (route) => {
      const headers = {
        'access-control-allow-origin': URLS.website,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': '*, content-type, x-fp-client',
      };
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      sent = route.request().postDataJSON();
      return route.fulfill({ status: 200, headers, json: { received: true } });
    });
    await page.goto(`${URLS.website}/contact`);
    await page.waitForLoadState('networkidle');
    const main = page.getByRole('main');
    await main.getByRole('button', { name: 'Pošalji poruku' }).click();
    expect(sent).toBeNull();
    await main.getByLabel('Ime').fill('Ana');
    await main.getByLabel('E-pošta').fill('ana@example.com');
    await main.getByLabel('Poruka').fill('Radite li subotom?');
    await main.getByRole('button', { name: 'Pošalji poruku' }).click();
    await expect(main.getByRole('status')).toContainText('ana@example.com');
    expect(sent).toMatchObject({ name: 'Ana', message: 'Radite li subotom?', website: '' });
  });

  test('the site switches to English and back on the same page', async ({ page }) => {
    await page.goto(`${URLS.website}/faq`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'sr-Latn');
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(/\/en\/faq$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('searchbox', { name: /search/i })).toBeVisible();
    // Links stay in the language.
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Plans and prices', exact: true })
      .click();
    await expect(page).toHaveURL(/\/en\/meal-plans$/);
    await expect(page.getByRole('heading', { level: 1, name: /Plans and prices/ })).toBeVisible();
    await page.getByRole('link', { name: 'Srpski' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /Planovi i cene/ })).toBeVisible();
    await expect(page).toHaveURL(/:\d+\/meal-plans$/);
  });

  for (const path of ['', '/how-it-works', '/weekly-menu', '/delivery-areas', '/terms', '/contact'])
    test(`English page has no Serbian around the content: /en${path}`, async ({ page }) => {
      const response = await page.goto(`${URLS.website}/en${path}`);
      expect(response?.status()).toBe(200);
      const shell = page.getByRole('banner').or(page.getByRole('contentinfo'));
      for (const part of await shell.all()) await expect(part).not.toContainText(/[čćžšđ]/i);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });

  test('is not indexable outside production', async ({ request }) => {
    const response = await request.get(URLS.website);
    expect(response.headers()['x-robots-tag']).toBe('noindex, nofollow');
    const robots = await (await request.get(`${URLS.website}/robots.txt`)).text();
    expect(robots).toContain('Disallow: /');
  });

  test('unknown meals are real 404s', async ({ page }) => {
    const response = await page.goto(`${URLS.website}/meals/does-not-exist`);
    expect(response?.status()).toBe(404);
  });
});

test.describe('customer web app (signed out)', () => {
  test('private pages redirect to login and keep the destination', async ({ page }) => {
    await page.goto(`${URLS.app}/dashboard`);
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
    await expect(page.getByRole('heading', { name: 'Prijava' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Glavna navigacija' })).toHaveCount(0);
  });

  test('login shows one generic error for bad credentials', async ({ page }) => {
    await page.goto(`${URLS.app}/login`);
    await dismissCookieNotice(page);
    await page.getByLabel('E-pošta').fill('nobody@int.fitpack.test');
    await page.getByLabel('Lozinka').fill('wrong-password-123');
    await page.getByRole('button', { name: 'Prijavi se' }).click();
    await expect(page.getByText('Pogrešna e-pošta ili lozinka.')).toBeVisible();
  });
});

test.describe('admin (signed out)', () => {
  test('requires a staff login', async ({ page }) => {
    await page.goto(`${URLS.admin}/dashboard`);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'Administracija' })).toBeVisible();
  });
});

test.describe('responsive layout', () => {
  for (const url of [
    URLS.website,
    `${URLS.app}/login`,
    `${URLS.app}/register`,
    `${URLS.admin}/login`,
  ]) {
    test(`no horizontal page scroll: ${url}`, async ({ page }) => {
      await page.goto(url);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('credential forms', () => {
  // Before hydration a form falls back to native submission; GET would put the password in
  // the URL, history and server logs.
  for (const url of [`${URLS.app}/login`, `${URLS.app}/register`, `${URLS.admin}/login`]) {
    test(`never submit passwords via GET: ${url}`, async ({ page }) => {
      await page.goto(url);
      const form = page.locator('form').filter({ has: page.locator('input[type="password"]') });
      await expect(form).toHaveAttribute('method', 'post');
    });
  }
});
