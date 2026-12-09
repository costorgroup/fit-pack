import { defineConfig, devices } from '@playwright/test';

/**
 * Cross-app smoke tests against production builds (`pnpm build` first).
 * The API is expected at :4000 with a migrated database; admin status checks adapt if not.
 */
const app = (name: string, port: number) => ({
  command: `pnpm --filter @fitpack/${name} start`,
  url: `http://localhost:${port}`,
  reuseExistingServer: !process.env.CI,
  timeout: 60_000,
});

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [app('web', 3000), app('app', 3001), app('admin', 3002)],
});
