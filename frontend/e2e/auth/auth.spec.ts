import { test, expect, accountFor } from "../fixtures/auth";

test.describe("Authentication", () => {
  test("valid credentials reach the workspace", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const admin = accountFor(accounts, "SYSTEM_ADMIN");
    await page.goto("/login");
    await page.getByLabel("University Email").fill(admin.email);
    await page.getByLabel("Password", { exact: true }).fill(admin.password);
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/workspace$/);
    await expect(page.locator("header")).toBeVisible();
  });

  test("invalid password is rejected", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const admin = accountFor(accounts, "SYSTEM_ADMIN");
    await page.goto("/login");
    await page.getByLabel("University Email").fill(admin.email);
    await page.getByLabel("Password", { exact: true }).fill("DefinitelyWrong1");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByRole("alert")).toContainText(/invalid/i);
    await expect(page).toHaveURL(/\/login$/);
  });

  test("empty credentials show validation errors", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByText(/required/i).first()).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("password visibility toggle works", async ({ page }) => {
    await page.goto("/login");
    const password = page.getByLabel("Password", { exact: true });
    await password.fill("Secret123");
    await expect(password).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: /show password/i }).click();
    await expect(password).toHaveAttribute("type", "text");
  });

  test("unauthenticated direct access redirects to login", async ({ page }) => {
    for (const route of ["/workspace", "/profile", "/settings", "/notifications"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login$/);
    }
  });

  test("logout ends the session", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const admin = accountFor(accounts, "SYSTEM_ADMIN");
    await page.goto("/login");
    await page.getByLabel("University Email").fill(admin.email);
    await page.getByLabel("Password", { exact: true }).fill(admin.password);
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL("**/workspace");
    await page.locator("aside").getByRole("button", { name: /sign out/i }).first().click();
    await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]') ?? document.querySelector('[aria-modal="true"]');
      const buttons = dialog ? [...dialog.querySelectorAll("button")] : [];
      buttons[buttons.length - 1]?.click();
    });
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/login$/);
  });
});
