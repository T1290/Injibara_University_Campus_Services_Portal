import { test, expect } from "../fixtures/workflow";
import { accountFor, login } from "../fixtures/auth";

async function openFixture(page, fixture, technician) {
  await login(page, technician);
  const card = page.locator("article").filter({ hasText: fixture.referenceNumber }).first();
  await expect(card).toBeVisible({ timeout: 20_000 });
  await card.getByRole("button", { name: /details/i }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

test.describe("Technician browser workflow", () => {
  test("sees an assigned request and accepts it", async ({ page, accounts, workflow }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const fixture = workflow.create("assigned");
    const technician = accountFor(accounts, "TECHNICIAN");
    await login(page, technician);

    const card = page.locator("article").filter({ hasText: fixture.referenceNumber }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    await card.getByRole("button", { name: /^accept/i }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: /accept assignment/i }).click();

    await expect(page.getByText(/accepted/i).first()).toBeVisible({ timeout: 20_000 });
  });

  test("submits a work-progress update that persists", async ({ page, accounts, workflow }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const fixture = workflow.create("in-progress");
    const technician = accountFor(accounts, "TECHNICIAN");
    await openFixture(page, fixture, technician);

    const note = `E2E work note ${Date.now()}`;
    await page.locator("#tech-work-note").fill(note);
    await page.getByRole("button", { name: /submit work update/i }).click();
    await expect(page.getByText(/work update recorded/i)).toBeVisible({ timeout: 20_000 });

    await page.reload();
    const card = page.locator("article").filter({ hasText: fixture.referenceNumber }).first();
    await card.getByRole("button", { name: /details/i }).first().click();
    await expect(page.getByRole("dialog").getByText(note)).toBeVisible({ timeout: 20_000 });
  });

  test("requests clarification with validation", async ({ page, accounts, workflow }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const fixture = workflow.create("in-progress");
    await openFixture(page, fixture, accountFor(accounts, "TECHNICIAN"));

    await page.getByRole("button", { name: /request clarification/i }).click();
    await expect(page.getByRole("alert")).toBeVisible();

    await page.locator("#tech-clarification").fill("E2E clarification: please confirm the room access details.");
    await page.getByRole("button", { name: /request clarification/i }).click();
    await expect(page.getByText(/clarification requested/i).first()).toBeVisible({ timeout: 20_000 });
  });

  test("submits a resolution for review", async ({ page, accounts, workflow }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const fixture = workflow.create("in-progress");
    await openFixture(page, fixture, accountFor(accounts, "TECHNICIAN"));

    await page.locator("#tech-resolution-problem").fill("E2E problem identified");
    await page.locator("#tech-resolution-work").fill("E2E work completed");
    await page.locator("#tech-resolution-outcome").fill("E2E outcome achieved");
    await page.getByRole("button", { name: /submit resolution/i }).click();
    await expect(page.getByText(/resolution submitted for review/i)).toBeVisible({ timeout: 20_000 });
  });
});
