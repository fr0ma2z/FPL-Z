import { defineConfig, devices } from "@playwright/test";
const launchOptions = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {};
export default defineConfig({
  testDir: "tests/e2e", timeout: 30_000, workers: 2, reporter: "line", use: { baseURL: "http://localhost:3100", launchOptions },
  // FPL points at a closed port, so these tests never touch the real service and always see the outage screen in live mode.
  webServer: { command: "npx next start -p 3100", url: "http://localhost:3100/api/health", env: { FPL_BASE_URL: "http://127.0.0.1:9/api/" }, reuseExistingServer: false },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions } }, { name: "phone", use: { ...devices["Pixel 7"], launchOptions } }],
});
