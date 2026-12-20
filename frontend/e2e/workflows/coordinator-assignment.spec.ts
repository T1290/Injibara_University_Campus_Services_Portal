import { test, expect } from "../fixtures/workflow";
import { accountFor, login } from "../fixtures/auth";

/**
 * Coordinator assignment workflow through the real UI.
 * Asserts the actual user experience (dialog closes) and the persisted
 * assignment (verified through the API), not just a transient banner.
 */
test.describe("Coordinator assignment workflow", () => {
  test("assigns an eligible technician and the assignment persists", async ({ page, accounts, workflow }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const fixture = workflow.create("reviewed");
    expect(fixture.status).toBe("UNDER_REVIEW");

    await login(page, accountFor(accounts, "COORDINATOR"));

    const card = page.locator("article").filter({ hasText: fixture.referenceNumber }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    await card.getByRole("button", { name: /review request/i }).click();
    await expect(page.getByText("Status history")).toBeVisible();
    await page.getByRole("button", { name: /assign work/i }).click();

    await page.locator("#assignment-team").selectOption({ label: "Electrical Services - Electrical Services" });
    const technicianOption = page.locator("#assignment-technician option").nth(1);
    await expect(technicianOption).toBeAttached({ timeout: 15_000 });
    const technicianName = ((await technicianOption.textContent()) ?? "").trim();
    expect(technicianName.length).toBeGreaterThan(0);
    await page.locator("#assignment-technician").selectOption({ index: 1 });

    console.log("FORM_STATE", await page.evaluate(() => {
      const team = document.querySelector('#assignment-team');
      const tech = document.querySelector('#assignment-technician');
      const submit = document.querySelector('[role="dialog"] button[type="submit"]');
      return JSON.stringify({ team: team?.value ?? null, technician: tech?.value ?? null, techDisabled: tech?.disabled ?? null, submitDisabled: submit?.disabled ?? null, submitText: submit?.textContent?.trim() ?? null });
    }));
    const [assignResponse] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/assignments") && r.request().method() === "POST"),
      page.locator('[role="dialog"] button[type="submit"]').last().click(),
    ]);
    console.log("ASSIGN_RESPONSE", assignResponse.status(), assignResponse.headers()["content-type"] ?? "", (await assignResponse.text()).slice(0, 400));

    // Actual UX: the assignment dialog closes after the backend confirms.
    await expect(page.locator('[role="dialog"]')).toBeHidden({ timeout: 20_000 });

    // Persistence: the API reports this technician as the active assignee.
    const token = await page.evaluate(() => sessionStorage.getItem("inu-campserve.access-token"));
    const apiUrl = process.env.E2E_API_URL ?? "http://localhost:4000";
    await expect
      .poll(
        async () => {
          const response = await page.request.get(
            `${apiUrl}/api/v1/requests?q=${fixture.referenceNumber}`,
            { headers: { Authorization: `Bearer ${token}` } },
          );
          const body = await response.json();
          return body?.data?.items?.[0]?.assignments?.[0]?.assignedToUser?.fullName ?? null;
        },
        { timeout: 20_000 },
      )
      .toBe(technicianName);

    // The Assigned Work section shows the same technician after a refresh.
    await page.reload();
    const assignedSection = page.locator("#assigned-work");
    await expect(assignedSection.getByText(fixture.referenceNumber).first()).toBeVisible({ timeout: 20_000 });
    await expect(assignedSection.getByText(technicianName).first()).toBeVisible({ timeout: 20_000 });
  });

  test("a failed assignment keeps the dialog open with an error and prevents duplicates", async ({ page, accounts, workflow }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    workflow.create("reviewed");
    await login(page, accountFor(accounts, "COORDINATOR"));

    const card = page.locator("article").first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    await card.getByRole("button", { name: /review request/i }).click();
    await page.getByRole("button", { name: /assign work/i }).click();
    await page.locator("#assignment-team").selectOption({ label: "Electrical Services - Electrical Services" });
    await expect(page.locator("#assignment-technician option").nth(1)).toBeAttached({ timeout: 15_000 });
    await page.locator("#assignment-technician").selectOption({ index: 1 });

    let assignmentRequests = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/assignments")) assignmentRequests += 1;
    });
    await page.route("**/api/v1/requests/*/assignments", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ success: false, error: { code: "DATABASE_ERROR", message: "Simulated assignment failure" } }),
      });
    });

    const submit = page.locator('[role="dialog"] button[type="submit"]').last();
    await submit.click();
    // While the request is pending the submit control is disabled (no duplicates).
    await expect(submit).toBeDisabled();

    await expect(page.getByText(/simulated assignment failure|could not|unexpected error/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.getByText(/was assigned/i)).toHaveCount(0);
    expect(assignmentRequests).toBe(1);

    await page.unroute("**/api/v1/requests/*/assignments");
  });
});
