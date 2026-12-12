import { defineConfig } from '@playwright/test';

// The tests work the app through its screens in a fresh browser profile, at the size of a
// phone held sideways (the app's target, SPEC: Platform and Delivery).
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:5199',
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    trace: 'off',
  },
  webServer: {
    command: 'npx vite --port 5199 --strictPort',
    url: 'http://localhost:5199',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
