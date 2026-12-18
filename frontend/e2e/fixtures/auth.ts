import { test as base, expect, type Page } from "@playwright/test";

export interface Account {
  role: string;
  name: string;
  email: string;
  password: string;
}

/** Accounts are supplied through E2E_ACCOUNTS (JSON); no credentials in source. */
export function loadAccounts(): Account[] {
  const raw = process.env.E2E_ACCOUNTS;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function accountFor(accounts: Account[], role: string): Account {
  const account = accounts.find((item) => item.role === role);
  if (!account) throw new Error(`No configured E2E account for role ${role}`);
  return account;
}

export async function login(page: Page, account: Account): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("University Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.waitForURL("**/workspace", { timeout: 25_000 });
}

export async function logout(page: Page): Promise<void> {
  await page.locator("aside").getByRole("button", { name: /sign out/i }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /sign out|log out|confirm|yes/i }).first().click();
  await page.waitForURL("**/login", { timeout: 15_000 });
}

export const test = base.extend<{ accounts: Account[] }>({
  accounts: async ({}, use) => {
    await use(loadAccounts());
  },
});

export { expect };
