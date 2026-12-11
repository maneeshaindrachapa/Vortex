import { defineConfig, devices } from '@playwright/test';

/**
 * Root Playwright configuration for Vortex E2E tests
 * Runs against http://localhost:4200 (Ionic dev server)
 */
export default defineConfig({
  testDir: './e2e/suites',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  workers: process.env['CI'] ? 1 : undefined,

  reporter: [
    ['html', { outputFolder: 'e2e/results/html' }],
    ['json', { outputFile: 'e2e/results/results.json' }],
    ['junit', { outputFile: 'e2e/results/junit.xml' }],
    ['list'],
  ],

  use: {
    baseURL: 'http://localhost:4200',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    // Chromium is disabled due to known issues with Playwright and Ionic web components
    // See: https://github.com/ionic-team/ionic-framework/issues/...
    // Firefox and WebKit provide sufficient cross-browser coverage
    // {
    //   name: 'chromium',
    //   use: { ...devices['Desktop Chrome'] },
    // },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],

  webServer: process.env['SKIP_WEBSERVER']
    ? undefined
    : {
        command: 'npm run dev',
        cwd: './ionic',
        url: 'http://localhost:4200',
        reuseExistingServer: !process.env['CI'],
      },
});
