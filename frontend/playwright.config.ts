import { defineConfig, devices } from "@playwright/test";

const BASE = {
  baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
  trace: "retain-on-failure" as const,
  screenshot: "only-on-failure" as const,
  video: "off" as const,
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: BASE,
  projects: [
    {
      name: "desktop-1440x900",
      grepInvert: /@responsive/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "laptop-1366x768",
      grep: /@responsive/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } },
    },
    {
      name: "tablet-1024x768",
      grep: /@responsive/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1024, height: 768 } },
    },
    {
      name: "mobile-390x844",
      grep: /@responsive/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } },
    },
  ],
});
