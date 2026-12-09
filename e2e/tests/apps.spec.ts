import { expect, LIGHT_ACCENT, test, toRgb, URLS } from './fixtures';

test.describe('website', () => {
  test('renders the home page with styled, accessible primary actions', async ({ page }) => {
    await page.goto(URLS.website);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const cta = page.getByRole('link', { name: 'Napravi nalog' });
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
    // Store URLs are not configured in development: shown as "uskoro" notes, not dead links.
    await expect(page.getByRole('note', { name: 'App Store — uskoro' })).toBeVisible();
    await expect(page.getByRole('link', { name: /App Store/ })).toHaveCount(0);
  });

  test('header: center links on desktop, menu button on phones', async ({ page, isMobile }) => {
    await page.goto(URLS.website);
    const desktopNav = page.getByRole('navigation', { name: 'Glavna navigacija', exact: true });
    if (!isMobile) {
      await expect(desktopNav.getByRole('link', { name: 'Cene' })).toBeVisible();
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
    await expect(mobileNav.getByRole('link', { name: 'Cene' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(mobileNav).toBeHidden();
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
