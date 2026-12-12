import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: ['live.spec.js'],
  timeout: 30000,
  fullyParallel: false,
  reporter: 'list',
  use: {
    channel: 'chrome',
    headless: true,
    viewport: { width: 1440, height: 1000 },
    // Only needed on this development machine while its negative DNS cache is stale.
    launchOptions: process.env.EXTRACTION_DNS_IP ? { args: [`--host-resolver-rules=MAP extraction.mercuriusdream.com ${process.env.EXTRACTION_DNS_IP}`] } : {},
  },
});
