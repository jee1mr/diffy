import { defineConfig } from '@playwright/test';
import config from './playwright.config.js';

export default defineConfig({
  ...config,
  outputDir: './test-results/pages',
  testMatch: '**/pages.spec.js',
  testIgnore: [],
  use: { ...config.use, baseURL: 'http://127.0.0.1:4175/diffy/' },
  webServer: {
    command: 'npm run preview:pages',
    url: 'http://127.0.0.1:4175/diffy/',
    reuseExistingServer: !process.env.CI,
  },
});
