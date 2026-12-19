import { test, expect, accountFor, login } from "../fixtures/auth";

test.describe("Profile", () => {
  test("the administrator has exactly one My Profile entry and a complete profile", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const admin = accountFor(accounts, "SYSTEM_ADMIN");
    await login(page, admin);

    const sidebarProfile = page.locator("aside").getByText("My Profile", { exact: true });
    await expect(sidebarProfile).toHaveCount(1);
    await sidebarProfile.click();
    await expect(page).toHaveURL(/\/profile$/);

    await expect(page.getByText("Personal information")).toBeVisible();
    await expect(page.getByText("University information")).toBeVisible();
    await expect(page.getByText("Account information")).toBeVisible();
    await expect(page.getByText(admin.email).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /edit profile/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /edit email/i })).toBeVisible();
  });

  test("a student cannot edit their email", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const student = accountFor(accounts, "STUDENT");
    await login(page, student);
    await page.goto("/profile");
    await expect(page.getByText("Personal information")).toBeVisible();
    await expect(page.getByRole("button", { name: /edit email/i })).toHaveCount(0);
  });

  test("avatar fallback or uploaded image is rendered in the header", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const admin = accountFor(accounts, "SYSTEM_ADMIN");
    await login(page, admin);
    const accountButton = page.locator("header").getByRole("button", { name: new RegExp(admin.name.split(" ")[0], "i") }).first();
    await expect(accountButton).toBeVisible();
    const avatarInside = await accountButton.evaluate(
      (button) => button.querySelector("img, span") !== null,
    );
    expect(avatarInside).toBe(true);
  });
});
