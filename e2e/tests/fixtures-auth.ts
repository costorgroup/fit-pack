import type { APIRequestContext, Page } from '@playwright/test';
import { expect, URLS } from './fixtures';

/** The web apps must be built against the same API (NEXT_PUBLIC_API_URL). */
export const API = process.env.E2E_API_URL ?? 'http://localhost:4000/v1';
export const SEED_PASSWORD = process.env.SEED_DEV_PASSWORD ?? 'FitPack-dev-2026!';
export const uniqueEmail = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@e2e.fitpack.test`;

/** Reads the newest message to `to` from the development mailbox (ADR 004). */
export const latestMail = async (request: APIRequestContext, to: string) => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const res = await request.get(`${API}/dev/mailbox`, { params: { to } });
    const messages = (await res.json()) as Array<{ text: string | null; subject: string }>;
    if (messages[0]?.text) return messages[0];
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No email for ${to}`);
};

/** The cookie notice covers the form on a phone and shifts drags on a desktop. */
export const dismissCookieNotice = async (page: Page) => {
  await page.waitForLoadState('networkidle');
  const decline = page.getByRole('button', { name: 'Samo neophodni' });
  if (await decline.isVisible()) await decline.click();
};

export const staffLogin = async (page: Page, email: string) => {
  await page.goto(`${URLS.admin}/login`);
  await dismissCookieNotice(page);
  await page.getByLabel('E-pošta').fill(email);
  await page.getByLabel('Lozinka').fill(SEED_PASSWORD);
  await page.getByRole('button', { name: 'Prijavi se' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
};
