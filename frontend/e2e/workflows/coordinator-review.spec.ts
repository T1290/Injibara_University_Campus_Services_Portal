import { test, expect } from "../fixtures/workflow";
import { accountFor, login } from "../fixtures/auth";

test.describe("Coordinator review workflow", () => {
  test("reviews and rejects a submitted request with a reason", async ({ page, accounts, workflow }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");

    // Deterministic isolated request created through the real services.
    const fixture = workflow.create("submitted");
    expect(fixture.status).toBe("SUBMITTED");

    await login(page, accountFor(accounts, "COORDINATOR"));

    const card = page.locator("article").filter({ hasText: fixture.referenceNumber }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    await card.getByRole("button", { name: /review request/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Status history")).toBeVisible();
    await expect(dialog.getByText(fixture.referenceNumber, { exact: false }).first()).toBeVisible();

    await dialog.locator("#review-reason").fill("E2E verification note: starting review");
    await dialog.getByRole("button", { name: /start review/i }).click();
    await expect(page.getByText(/is now Under Review/i)).toBeVisible({ timeout: 20_000 });

    await dialog.locator("#review-reason").fill("E2E verification: rejected by the automated coordinator test");
    await dialog.getByRole("button", { name: /reject request/i }).click();
    await expect(page.getByText(/is now Rejected/i)).toBeVisible({ timeout: 20_000 });

    // The history records the transitions from the backend.
    await expect(dialog.getByText(/Submitted → Under Review|Submitted \u2192 Under Review/i).first()).toBeVisible({ timeout: 20_000 });
  });
});
