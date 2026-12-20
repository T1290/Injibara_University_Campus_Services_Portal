import { test, expect } from "../fixtures/workflow";
import { accountFor, login } from "../fixtures/auth";

test.describe("Coordinator resolution rejection", () => {
  test("requires a reason and persists the rejection", async ({ page, accounts, workflow }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");

    const fixture = workflow.create("resolved");
    expect(fixture.status).toBe("RESOLVED");

    await login(page, accountFor(accounts, "COORDINATOR"));

    const row = page.locator("#resolution-review tr").filter({ hasText: fixture.referenceNumber }).first();
    await expect(row).toBeVisible({ timeout: 20_000 });
    await row.getByRole("button", { name: /review/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/fixture outcome/i).first()).toBeVisible({ timeout: 20_000 });

    await dialog.getByRole("button", { name: /^reject$/i }).first().click();
    const reasonField = dialog.locator('textarea[id^="resolution-reject-"]');
    await expect(reasonField).toBeVisible();

    // Empty reason: the existing validation must block submission.
    await dialog.getByRole("button", { name: /confirm rejection/i }).click();
    await expect(reasonField).toBeVisible();
    await expect(dialog.getByText(/^rejected$/i)).toHaveCount(0);

    await reasonField.fill("E2E verification: the submitted evidence was insufficient; please repeat the diagnostics.");
    await dialog.getByRole("button", { name: /confirm rejection/i }).click();
    await expect(dialog.getByText(/rejected/i).first()).toBeVisible({ timeout: 20_000 });
  });
});
