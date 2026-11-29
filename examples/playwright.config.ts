import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  outputDir: '../test-results/frameworks',
  fullyParallel: true,
  timeout: 15_000,
  expect: { timeout: 3_000 },
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 2 : undefined,
  reporter: 'list',
  use: {
    viewport: { width: 1280, height: 1000 },
    channel: process.env.KOMA_BROWSER_CHANNEL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'react', use: { baseURL: 'http://127.0.0.1:4174' } },
    { name: 'vue', use: { baseURL: 'http://127.0.0.1:4175' } },
  ],
  webServer: [
    {
      command: 'npm run dev --workspace @koma-ui/example-react -- --port 4174 --strictPort',
      cwd: repositoryRoot,
      url: 'http://127.0.0.1:4174',
      reuseExistingServer: !process.env.CI,
      timeout: 15_000,
    },
    {
      command: 'npm run dev --workspace @koma-ui/example-vue -- --port 4175 --strictPort',
      cwd: repositoryRoot,
      url: 'http://127.0.0.1:4175',
      reuseExistingServer: !process.env.CI,
      timeout: 15_000,
    },
  ],
});
