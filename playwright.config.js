import { defineConfig, devices } from '@playwright/test'

// Deliberately not configurable to a remote/production host. Every browser and
// API request uses the public gateway, including patient/staff navigation.
const baseURL = 'http://localhost:3000'

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  // Mutating scenarios must not silently run again against persistent data.
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  outputDir: 'test-results',
  use: {
    baseURL,
    // Use Chromium's new headless mode; no separate headless-shell download.
    channel: 'chromium',
    actionTimeout: 15_000,
    navigationTimeout: 90_000,
    // Even synthetic flows exercise password fields and authenticated pages.
    trace: 'off', screenshot: 'off', video: 'off',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], browserName: 'chromium' } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
  ],
  webServer: {
    // The existing root script supervises all three Nuxt dev servers (:3000,
    // :3001, :3002). Do not start a second set with three competing commands.
    command: 'pnpm dev',
    url: `${baseURL}/api/health`,
    timeout: 180_000,
    // Never run mutating tests against a developer's existing database/server.
    reuseExistingServer: false,
    env: {
      DATABASE_URL: '', NUXT_DATABASE_URL: '', NUXT_DEMO_MODE: 'true',
      NUXT_SITE_URL: baseURL,
      NUXT_DATABASE_DATA_DIR: 'memory://',
    },
    stdout: 'ignore',
    stderr: 'pipe',
  },
})