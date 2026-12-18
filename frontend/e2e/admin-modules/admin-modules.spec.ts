import { test, expect, accountFor, login } from "../fixtures/auth";

test.describe("Administrator modules", () => {
  test("every administrative module renders for the administrator", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "SYSTEM_ADMIN"));

    const modules: Array<[string, RegExp]> = [
      ["/workspace/announcements", /Announcements/i],
      ["/workspace/locations", /Campus Locations/i],
      ["/workspace/reports", /Reports/i],
      ["/workspace/password-recovery", /Password Recovery Requests/i],
      ["/notifications", /Notifications/i],
      ["/workspace/users", /User Management/i],
    ];

    for (const [route, heading] of modules) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1, name: heading }).first()).toBeVisible();
    }
  });
});
