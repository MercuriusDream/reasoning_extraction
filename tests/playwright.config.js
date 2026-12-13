import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testIgnore: ['live.spec.js'],
  timeout: 30000,
  fullyParallel: false,
  // Leave capacity for the preview server and Chrome's animation timeline.
  workers: 3,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: process.env.EXTRACTION_TEST_URL ?? 'http://127.0.0.1:8000',
    channel: 'chrome',
    headless: true,
    viewport: { width: 390, height: 844 },
  },
});
