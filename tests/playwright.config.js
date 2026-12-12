import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testIgnore: ['live.spec.js'],
  timeout: 30000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: process.env.EXTRACTION_TEST_URL ?? 'http://127.0.0.1:8765',
    channel: 'chrome',
    headless: true,
    viewport: { width: 390, height: 844 },
  },
});
