import { test, expect, accountFor, login } from "../fixtures/auth";

test.describe("Responsive layout @responsive", () => {
  test("dashboard, navigation and profile fit the viewport", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "SYSTEM_ADMIN"));
    await expect(page.locator("header")).toBeVisible();

    const noHorizontalOverflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(await noHorizontalOverflow()).toBe(true);

    const width = page.viewportSize()?.width ?? 1440;
    if (width < 1024) {
      const menu = page.getByRole("button", { name: /open navigation menu/i });
      await expect(menu).toBeVisible();
      await menu.click();
      await expect(page.locator("aside").last()).toBeVisible();
    } else {
      await expect(page.locator("aside").first()).toBeVisible();
    }

    await page.goto("/profile");
    await expect(page.getByText("Personal information")).toBeVisible();
    expect(await noHorizontalOverflow()).toBe(true);
  });
});
