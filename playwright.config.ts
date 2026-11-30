import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://localhost:3100',
    viewport: { width: 390, height: 844 },
    headless: true,
    launchOptions: process.env.CI
      ? undefined
      : { executablePath: '/usr/bin/google-chrome' },
  },
  webServer: {
    command: 'node tests/e2e/start-test-server.mjs',
    url: 'http://localhost:3100/login',
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
