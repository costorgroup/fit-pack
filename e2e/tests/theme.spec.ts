import type { Page } from '@playwright/test';
import { bodyBackground, DARK_BG, expect, LIGHT_BG, test, URLS } from './fixtures';

const themeButton = (page: Page) =>
  page.getByRole('contentinfo').getByRole('button', { name: /Promeni temu/ });

test.describe('theme modes', () => {
  test('follows the system preference with no stored choice', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(URLS.website);
    expect(await page.locator('html').getAttribute('data-theme')).toBeNull();
    await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
    expect(await bodyBackground(page)).toBe(DARK_BG);

    // System mode follows an OS change while the page is open.
    await page.emulateMedia({ colorScheme: 'light' });
    expect(await bodyBackground(page)).toBe(LIGHT_BG);
  });

  test('an explicit choice from the footer theme modal persists in a cookie across reloads', async ({
    page,
    context,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(URLS.website);
    await expect(themeButton(page)).toHaveAccessibleName('Tema: Sistemska. Promeni temu');
    await themeButton(page).click();
    const dialog = page.getByRole('dialog', { name: 'Izgled aplikacije' });
    await expect(dialog.getByRole('radio', { name: 'Sistemska' })).toBeChecked();
    await dialog.getByRole('radio', { name: 'Tamna' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await bodyBackground(page)).toBe(DARK_BG);
    const cookies = await context.cookies(URLS.website);
    expect(cookies.find((c) => c.name === 'fp-theme')?.value).toBe('dark');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(themeButton(page)).toBeFocused();

    await page.reload();
    // Applied by the inline head script before hydration: no flash of the light theme.
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(themeButton(page)).toHaveAccessibleName('Tema: Tamna. Promeni temu');

    await themeButton(page).click();
    await page.getByRole('dialog').getByRole('radio', { name: 'Sistemska' }).check();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
    await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
    expect(await bodyBackground(page)).toBe(LIGHT_BG);
  });

  test('other tabs of the same site follow a change', async ({ context }) => {
    const first = await context.newPage();
    const second = await context.newPage();
    await first.goto(URLS.website);
    await second.goto(URLS.website);
    await themeButton(first).click();
    await first.getByRole('dialog').getByRole('radio', { name: 'Svetla' }).check();
    await expect(second.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});
