import { test as base } from "@playwright/test";
import { accountFor, loadAccounts, type Account } from "./accounts";

export { accountFor, loadAccounts };
export type { Account };

export async function login(page: import("@playwright/test").Page, account: Account): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("University Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.waitForURL("**/workspace", { timeout: 25_000 });
}

export async function logout(page: import("@playwright/test").Page): Promise<void> {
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

export { expect } from "@playwright/test";
