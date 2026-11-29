import { defineConfig } from '@playwright/test';

const snapshotPlatform = process.env.KOMA_CI_SCREENSHOTS === '1' ? 'github-windows' : '{platform}';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  timeout: 12_000,
  expect: {
    timeout: 3_000,
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', scale: 'css' },
  },
  snapshotPathTemplate: `{testDir}/__screenshots__/${snapshotPlatform}/{arg}{ext}`,
  updateSnapshots: process.env.CI ? 'none' : undefined,
  outputDir: 'test-results',
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1440, height: 1000 },
    channel: process.env.KOMA_BROWSER_CHANNEL,
  },
  webServer: {
    command: 'npm run dev -- --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 15_000,
  },
});
