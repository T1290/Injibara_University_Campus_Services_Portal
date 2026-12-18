import { test, expect, accountFor, login } from "../fixtures/auth";

test.describe("Administrator dashboard", () => {
  test("shows statistics and system activity but not the Recent Service Requests widget", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const admin = accountFor(accounts, "SYSTEM_ADMIN");
    await login(page, admin);

    await expect(page.getByText("Recent System Activity")).toBeVisible();
    await expect(page.getByText("Recent Service Requests")).toHaveCount(0);
    await expect(page.getByText(/total users/i).first()).toBeVisible();
  });

  test("Service Requests module remains reachable from navigation", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const admin = accountFor(accounts, "SYSTEM_ADMIN");
    await login(page, admin);
    await page.goto("/workspace/requests");
    await expect(page.getByRole("heading", { name: "Service Requests", level: 1 }).first()).toBeVisible();
    await expect(page.getByText(/No Service Requests Yet|Request ID/).first()).toBeVisible();
  });
});
