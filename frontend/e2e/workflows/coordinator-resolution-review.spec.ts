import { test, expect } from "../fixtures/workflow";
import { accountFor, login } from "../fixtures/auth";

test.describe("Coordinator resolution review", () => {
  test("approves a submitted resolution and persists it", async ({ page, accounts, workflow }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");

    // Real workflow fixture: submitted -> assigned -> accepted -> resolution submitted.
    const fixture = workflow.create("resolved");
    expect(fixture.status).toBe("RESOLVED");

    await login(page, accountFor(accounts, "COORDINATOR"));

    const section = page.locator("#resolution-review");
    const row = section.locator("tr").filter({ hasText: fixture.referenceNumber }).first();
    await expect(row).toBeVisible({ timeout: 20_000 });
    await row.getByRole("button", { name: /review/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/fixture problem|fixture work completed|fixture outcome/i).first()).toBeVisible({ timeout: 20_000 });

    await dialog.getByRole("button", { name: /^approve$/i }).first().click();
    await expect(dialog.getByText(/approved/i).first()).toBeVisible({ timeout: 20_000 });

    // Persistence after a full reload.
    await page.reload();
    await expect(page.locator("#resolution-review").locator("tr").filter({ hasText: fixture.referenceNumber }).first()).toBeVisible({ timeout: 20_000 });
    await page.locator("#resolution-review").locator("tr").filter({ hasText: fixture.referenceNumber }).first().getByRole("button", { name: /review/i }).click();
    await expect(page.getByRole("dialog").getByText(/approved/i).first()).toBeVisible({ timeout: 20_000 });
  });
});
