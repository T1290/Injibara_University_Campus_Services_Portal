import { test, expect } from "../fixtures/workflow";
import { accountFor, login } from "../fixtures/auth";

test.describe("Coordinator reassignment", () => {
  test("reassigns from Technician A to Technician B and persists", async ({ page, accounts, workflow }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");

    const fixture = workflow.create("assigned");
    expect(fixture.status).toBe("ASSIGNED");
    expect(fixture.assignee).toBe("E2E Technician");

    await login(page, accountFor(accounts, "COORDINATOR"));
    const apiUrl = process.env.E2E_API_URL ?? "http://localhost:4000";
    const token = await page.evaluate(() => sessionStorage.getItem("inu-campserve.access-token"));
    const headers = { Authorization: `Bearer ${token}` };

    const card = page.locator("article").filter({ hasText: fixture.referenceNumber }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    await card.getByRole("button", { name: /review request/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^reassign$/i }).click();

    await page.locator("#reassignment-reason").fill("E2E verification: workload balancing");
    await page.locator("#assignment-team").selectOption({ label: "Electrical Services - Electrical Services" });
    await expect(page.locator("#assignment-technician option").nth(1)).toBeAttached({ timeout: 15_000 });
    await page.locator("#assignment-technician").selectOption({ label: "E2E Technician Two" });

    await page.locator('[role="dialog"] button[type="submit"]').last().click();
    await expect(page.getByRole("heading", { name: /confirm reassignment/i })).toBeVisible({ timeout: 15_000 });
    const [reassignResponse] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/assignments") && r.request().method() === "POST"),
      page.locator('[role="dialog"] button[type="submit"]').last().click(),
    ]);
    console.log("REASSIGN_RESPONSE", reassignResponse.status(), reassignResponse.url(), (await reassignResponse.text()).slice(0, 300));
    await expect(page.locator("#assignment-team")).toBeHidden({ timeout: 20_000 });

    // Current assignee through the API (active assignment only).
    const detail = await page.request.get(`${apiUrl}/api/v1/requests/${fixture.requestId}`, { headers });
    const detailBody = await detail.json();
    expect(detailBody.data.request.assignments[0].assignedToUser.fullName).toBe("E2E Technician Two");

    // History agrees with the backend rule: the previous assignment is REASSIGNED.
    const history = await page.request.get(`${apiUrl}/api/v1/requests/${fixture.requestId}/assignments`, { headers });
    const historyBody = await history.json();
    const entries = historyBody.data.assignments;
    expect(entries.length).toBeGreaterThanOrEqual(2);
    const active = entries.filter((entry) => entry.status === "ACTIVE");
    const previous = entries.filter((entry) => entry.status === "REASSIGNED");
    expect(active).toHaveLength(1);
    expect(active[0].assignedToUser.fullName).toBe("E2E Technician Two");
    expect(previous).toHaveLength(1);
    expect(previous[0].assignedToUser.fullName).toBe("E2E Technician");

    // Reload persistence.
    await page.reload();
    const reloadedCard = page.locator("article").filter({ hasText: fixture.referenceNumber }).first();
    await expect(reloadedCard).toBeVisible({ timeout: 20_000 });
    await expect(reloadedCard.getByText("E2E Technician Two").first()).toBeVisible({ timeout: 20_000 });
  });
});
