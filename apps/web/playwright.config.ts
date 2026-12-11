import { DEFAULT_LOCALE } from "@donationwatch/core/utils/locales";
import { defineConfig, devices } from "@playwright/test";
import { availableParallelism } from "node:os";

const isCI = !!process.env.CI;
/* Own port, so the tests' server can run next to a regular `pnpm dev`.
 * Set E2E_PORT when another checkout already serves port 3001: a running
 * server on the port is reused, with its code and data. */
const PORT = process.env.E2E_PORT ?? "3001";
const BASE_URL = `http://localhost:${PORT}`;

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: "./e2e",
  /* Compile every route on the dev server before tests start */
  globalSetup: "./e2e/global-setup.ts",
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: isCI,
  /* Retry on CI only */
  retries: isCI ? 2 : 0,
  /* Opt out of parallel tests on CI, utilize CPU cores locally.
   * On small machines (e.g. a Raspberry Pi) two browsers plus `next dev`
   * saturate the CPU and tests time out, so run serially there. */
  workers: isCI ? 2 : availableParallelism() <= 4 ? 1 : undefined,

  // In CI we increase the timeout to 60s
  timeout: isCI ? 60 * 1000 : undefined,

  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: isCI
    ? [["blob"], ["github"]]
    : [["html", { open: "never" }], ["list"]],

  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: `${BASE_URL}/${DEFAULT_LOCALE}`,
    locale: DEFAULT_LOCALE,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: "on-first-retry",
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: "Desktop Chrome",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],

  /* Generate the fake dataset if it is out of date, then serve it from its own
   * dev server. Real data is never touched. */
  webServer: {
    command: `pnpm --dir ../.. run data:fake && pnpm run dev:turbo --port ${PORT}`,
    env: { FAKE: "true", NEXT_PUBLIC_DEV_PORT: PORT },
    url: BASE_URL,
    reuseExistingServer: !isCI,
    timeout: 5 * 60 * 1000,
  },
});
