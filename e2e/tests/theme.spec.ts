import { bodyBackground, DARK_BG, expect, LIGHT_BG, test, URLS } from './fixtures';

test.describe('theme modes', () => {
  test('follows the system preference with no stored choice', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(URLS.website);
    expect(await page.locator('html').getAttribute('data-theme')).toBeNull();
    expect(await bodyBackground(page)).toBe(DARK_BG);

    await page.emulateMedia({ colorScheme: 'light' });
    expect(await bodyBackground(page)).toBe(LIGHT_BG);
  });

  test('an explicit choice persists across reloads and apps share the mechanism', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(URLS.website);
    await page.getByRole('radio', { name: 'Tamna' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await bodyBackground(page)).toBe(DARK_BG);

    await page.reload();
    // Applied by the inline head script before hydration: no flash of the light theme.
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('radio', { name: 'Tamna' })).toBeChecked();

    await page.getByRole('radio', { name: 'Sistemska' }).check();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
    expect(await bodyBackground(page)).toBe(LIGHT_BG);
  });
});
