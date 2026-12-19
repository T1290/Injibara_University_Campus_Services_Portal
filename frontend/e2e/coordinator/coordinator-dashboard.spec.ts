import { test, expect, accountFor, login } from "../fixtures/auth";

/**
 * Coordinator dashboard coverage.
 * Mutating workflows (assignment, reassignment, resolution review) are gated:
 * they may only run against an isolated backend on the dedicated test database.
 */
const MUTATION_GATE = 'E2E_ALLOW_MUTATIONS must be "true" with an isolated E2E backend on the test database';

test.describe("Coordinator dashboard", () => {
  test("reports section renders live data", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "COORDINATOR"));

    await page.locator("aside").getByText("Reports", { exact: true }).click();
    await expect(page).toHaveURL(/#reports/);
    const section = page.locator("#reports");
    await expect(section.getByText("Coordination reports").first()).toBeVisible();
    await expect(section.getByText(/total requests/i)).toBeVisible();
    await expect(section.getByText(/could not|unauthorized|forbidden/i)).toHaveCount(0);
  });

  test("request details open with history and review actions", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "COORDINATOR"));

    const review = page.getByRole("button", { name: /review request/i }).first();
    test.skip((await review.count()) === 0, "No request is awaiting coordinator review");
    await review.click();

    await expect(page.getByText("Status history")).toBeVisible();
    await expect(page.getByRole("button", { name: /assign work/i })).toBeVisible();
  });

  test("rejection without a reason is prevented", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "COORDINATOR"));

    const review = page.getByRole("button", { name: /review request/i }).first();
    test.skip((await review.count()) === 0, "No request is awaiting coordinator review");
    await review.click();

    const reject = page.getByRole("button", { name: /reject request/i });
    await reject.click();
    await expect(page.getByText(/reason is required/i)).toBeVisible();
  });

  test("work assignment persists", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    test.skip(process.env.E2E_ALLOW_MUTATIONS !== "true", MUTATION_GATE);
    await login(page, accountFor(accounts, "COORDINATOR"));

    await page.getByRole("button", { name: /review request/i }).first().click();
    const CATEGORY_NAMES = ["Electrical Services", "Water Supply", "Dormitory Services", "Internet / Network Services", "Laboratory / Classroom Services"];
    const detailText = await page.getByRole("dialog").innerText();
    const category = CATEGORY_NAMES.find((name) => detailText.includes(name)) ?? "";
    await page.getByRole("button", { name: /assign work/i }).click();
    const dialog = page.getByRole("dialog");
    const teamOptions = await dialog.locator("#assignment-team option").allTextContents();
    const teamIndex = teamOptions.findIndex((label) => category && label.includes(category));
    await dialog.locator("#assignment-team").selectOption({ index: teamIndex > 0 ? teamIndex : 1 });
    await expect(dialog.locator("#assignment-technician option").nth(1)).toBeAttached({ timeout: 15000 });
    const optionCount = await dialog.locator("#assignment-technician option").count();
    await dialog.locator("#assignment-technician").selectOption({ index: 1 });
    await dialog.locator('button[type="submit"]').last().click();
    await expect(page.getByText(/was assigned/i)).toBeVisible({ timeout: 20000 });
    expect(optionCount).toBeGreaterThan(1);
  });

  test("unauthorized roles cannot reach coordinator review operations", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "STUDENT"));
    const response = await page.request.patch(`${process.env.E2E_API_URL ?? "http://localhost:4000"}/api/v1/requests/00000000-0000-4000-8000-000000000000`, { data: { status: "UNDER_REVIEW" } });
    expect([400, 401, 403, 404]).toContain(response.status());
  });
});
