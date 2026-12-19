import { test, expect, accountFor, login } from "../fixtures/auth";

/**
 * Student browser workflow: submit a service request through the real UI and
 * verify it persists. Runs against the isolated E2E backend only.
 */
test.describe("Student service request workflow", () => {
  test("submits a request that persists after refresh", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const student = accountFor(accounts, "STUDENT");
    const title = `E2E student request ${Date.now()}`;

    await login(page, student);
    await page.getByRole("button", { name: "New request" }).click();
    await expect(page.getByRole("heading", { name: /submit a service request/i })).toBeVisible();

    await page.locator("#student-request-title").fill(title);
    await page.locator("#student-request-description").fill("Created by the Playwright student workflow test.");
    await page.locator("#student-request-category").selectOption({ index: 1 });
    await page.locator("#student-request-location-text").fill("Block A, room 101");

    const submit = page.getByRole("dialog").getByRole("button", { name: /^submit request$/i });
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(page.getByText(/your service request was submitted/i)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(title).first()).toBeVisible({ timeout: 15_000 });

    await page.reload();
    await expect(page.getByText(title).first()).toBeVisible({ timeout: 15_000 });
  });

  test("students cannot reach administrator or coordinator modules", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "STUDENT"));

    const adminResponse = await page.request.get(
      `${process.env.E2E_API_URL ?? "http://localhost:4000"}/api/v1/admin/users`,
    );
    expect([401, 403]).toContain(adminResponse.status());

    await page.goto("/workspace/users");
    await expect(page.getByText("User Management")).toHaveCount(0);
  });
});
