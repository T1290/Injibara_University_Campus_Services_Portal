import { test, expect, accountFor, login } from "../fixtures/auth";

const ROLES = [
  "SYSTEM_ADMIN",
  "STUDENT",
  "INSTRUCTOR",
  "ADMIN_STAFF",
  "COORDINATOR",
  "TECHNICIAN",
  "SUPERVISOR",
  "MANAGEMENT",
];

test.describe("Eight-role access matrix", () => {
  for (const role of ROLES) {
    test(`${role} logs in, reaches a dashboard and can open its profile`, async ({ page, accounts }) => {
      test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
      const account = accountFor(accounts, role);

      await login(page, account);
      await expect(page).toHaveURL(/\/workspace$/);
      await expect(page.locator("aside")).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

      await page.goto("/profile");
      await expect(page.getByText("Personal information")).toBeVisible();
      await expect(page.getByText(account.name, { exact: false }).first()).toBeVisible();

      await page.goto("/settings");
      await expect(page.getByText("Notification preferences")).toBeVisible();
    });
  }

  test("non-administrators cannot open administrator modules", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const student = accountFor(accounts, "STUDENT");
    await login(page, student);
    const response = await page.request.get(`${process.env.E2E_API_URL ?? "http://localhost:4000"}/api/v1/admin/users`);
    expect([401, 403]).toContain(response.status());
    await page.goto("/workspace/users");
    await expect(page.getByText("User Management")).toHaveCount(0);
  });
});
