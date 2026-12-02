import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (INT257 Unit VI: testing overview).
 *
 *   pnpm test:e2e                      # starts `next dev` on port 3200 and runs every spec
 *   PW_CHANNEL=msedge pnpm test:e2e    # use an installed Edge/Chrome instead of downloading Chromium
 *
 * e2e/admin.spec.ts needs a real Supabase admin (TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD)
 * and is skipped without them.
 */
const PORT = Number(process.env.E2E_PORT ?? 3200);

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: process.env.PW_CHANNEL || undefined,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_NO_SERVER
    ? undefined
    : {
        command: `pnpm exec next dev -p ${PORT}`,
        url: `http://localhost:${PORT}/lab`,
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
