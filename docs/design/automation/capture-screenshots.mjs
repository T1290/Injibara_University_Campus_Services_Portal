/**
 * INU CampServe screenshot capture (Playwright).
 *
 * STATUS: template. Playwright is not installed in this project, so this file
 * has NOT been executed. Install it as a dev dependency and provide accounts:
 *
 *   npm i -D playwright && npx playwright install chromium
 *   $env:APP_URL="http://localhost:5173"
 *   $env:CAMPSERVE_ACCOUNTS='[{"role":"student","email":"...","password":"..."}]'
 *   node docs/design/automation/capture-screenshots.mjs
 *
 * Credentials come from the environment and are never written to disk or logs.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.APP_URL ?? "http://localhost:5173";
const ACCOUNTS = JSON.parse(process.env.CAMPSERVE_ACCOUNTS ?? "[]");
const OUT = path.resolve("docs/design/screenshots");

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const SHARED_PAGES = [
  { path: "/profile", name: "profile", marker: "Personal information" },
  { path: "/settings", name: "settings", marker: "Notification preferences" },
  { path: "/notifications", name: "notifications", marker: "Your notifications" },
];

const ADMIN_PAGES = [
  { path: "/workspace/users", name: "admin-users-list", marker: "User Management" },
  { path: "/workspace/requests", name: "admin-service-requests", marker: "Service Requests" },
  { path: "/workspace/password-recovery", name: "admin-password-recovery", marker: "Password Recovery Requests" },
  { path: "/workspace/audit-logs", name: "admin-audit-logs", marker: "Audit Logs" },
  { path: "/workspace/reports", name: "admin-reports", marker: "Reports" },
];

async function shoot(page, dir, name, fullPage = true) {
  const target = path.join(OUT, dir);
  fs.mkdirSync(target, { recursive: true });
  await page.waitForTimeout(600); // let animations settle
  await page.screenshot({ path: path.join(target, `${name}.png`), fullPage });
}

async function login(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.getByLabel(/university email/i).fill(email);
  await page.getByLabel(/^password/i).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL("**/workspace", { timeout: 20000 });
}

const browser = await chromium.launch();
try {
  for (const account of ACCOUNTS) {
    const context = await browser.newContext({ viewport: DESKTOP });
    const page = await context.newPage();
    await login(page, account.email, account.password);
    await shoot(page, account.role, `${account.role}-dashboard`);

    for (const target of [
      ...SHARED_PAGES,
      ...(account.role === "system-admin" ? ADMIN_PAGES : []),
    ]) {
      await page.goto(`${BASE}${target.path}`, { waitUntil: "networkidle" });
      await page.getByText(target.marker).first().waitFor({ timeout: 15000 });
      await shoot(page, target.path.startsWith("/workspace") || account.role === "system-admin" ? "system-admin" : "shared", `${account.role}-${target.name}`);
    }

    const mobile = await browser.newContext({ viewport: MOBILE });
    const mobilePage = await mobile.newPage();
    await login(mobilePage, account.email, account.password);
    await shoot(mobilePage, "responsive", `${account.role}-dashboard-mobile`);
    await mobile.close();
    await context.close();
  }
} finally {
  await browser.close();
}
