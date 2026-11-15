import { defineConfig, devices } from '@playwright/test';
import { DEVICE_SCALE_FACTOR } from './tests/ui/budgets.js';

// Separate from the dev port so checks run while `npm run dev` is up.
const PORT = Number(process.env.BASAL_INSTINCT_UI_CHECK_PORT) || 5181;

export default defineConfig({
  testDir: 'tests/ui',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    baseURL: `http://localhost:${PORT}`,
  },
  // Checks the production build, the same CSS and images people get.
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
