import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

/** E2E against the production build (service worker included), phone-sized. */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/PawStudy/`,
    trace: 'off',
    locale: 'fr-FR',
  },
  projects: [{ name: 'mobile', use: { ...devices['Pixel 7'], browserName: 'chromium' } }],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/PawStudy/`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
