import { defineConfig, devices } from "@playwright/test";
const exe = process.env.NF_CHROMIUM ? { launchOptions: { executablePath: process.env.NF_CHROMIUM } } : {};
export default defineConfig({
  testDir: "tests/e2e", timeout: 90_000, retries: 0, workers: 2, reporter: [["list"]],
  use: { baseURL: process.env.NF_URL ?? "http://127.0.0.1:4330/naad-forge/", ...exe },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }, ...(process.env.NF_ALL_BROWSERS ? [{ name: "firefox", use: { ...devices["Desktop Firefox"], launchOptions: {} }, grepInvert: /@chromium/ }, { name: "webkit", use: { ...devices["Desktop Safari"], launchOptions: {} }, grepInvert: /@chromium/ }] : [])],
  webServer: process.env.NF_URL ? undefined : { command: "node scripts/serve.mjs 4330", url: "http://127.0.0.1:4330/naad-forge/", reuseExistingServer: true },
});
