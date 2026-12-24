import { defineConfig } from '@playwright/test';

const PORT = 4317;
export default defineConfig({
  testDir: 'e2e',
  // GitHub dessine la carte sans carte graphique, sur deux cœurs : tout y est trois à quatre fois plus lent
  timeout: process.env.CI ? 60_000 : 20_000,
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 6,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: process.env.CI ? 'chrome' : 'msedge',
    launchOptions: { args: process.env.CI ? ['--enable-unsafe-swiftshader'] : ['--enable-gpu', '--ignore-gpu-blocklist'] },
    locale: 'fr-FR',
  },
  projects: [
    { name: 'téléphone', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } },
    { name: 'petit téléphone', use: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } },
    { name: 'pc', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: { command: `npx vite preview --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: false },
});
