import { test, expect } from "@playwright/test";
import { accountFor, loadAccounts, login } from "../fixtures/auth";

const CATEGORY_NAMES = ["Electrical Services", "Water Supply", "Dormitory Services", "Internet / Network Services", "Laboratory / Classroom Services"];

test.describe("Multi-role service request lifecycle", () => {
  test("student -> coordinator -> technician -> coordinator -> student", async ({ page }) => {
    test.setTimeout(180_000);
    const accounts = loadAccounts();
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    const student = accountFor(accounts, "STUDENT");
    const coordinator = accountFor(accounts, "COORDINATOR");
    const technician = accountFor(accounts, "TECHNICIAN");
    const uniqueTitle = `E2E lifecycle ${Date.now()}`;

    // ---------- Stage A: Student submits ----------
    await login(page, student);
    await page.getByRole("button", { name: "New request" }).click();
    await page.locator("#student-request-title").fill(uniqueTitle);
    await page.locator("#student-request-description").fill("Lifecycle test request created through the browser.");
    await page.locator("#student-request-category").selectOption({ index: 1 });
    await page.locator("#student-request-location-text").fill("Block A, room 202");
    await page.getByRole("dialog").getByRole("button", { name: /^submit request$/i }).click();

    const confirmation = page.getByText(/your service request was submitted.*reference/i).first();
    await expect(confirmation).toBeVisible({ timeout: 20_000 });
    const confirmationText = await confirmation.textContent();
    const reference = (confirmationText ?? "").match(/INU-\d{4}-\d+/)?.[0] ?? "";
    expect(reference).toMatch(/^INU-\d{4}-\d+$/);
    await expect(page.locator("article").filter({ hasText: uniqueTitle }).first()).toBeVisible({ timeout: 15_000 });

    // ---------- Stage B: Coordinator reviews and assigns ----------
    await page.evaluate(() => sessionStorage.clear());
    await login(page, coordinator);
    const queueCard = page.locator("article").filter({ hasText: reference }).first();
    await expect(queueCard).toBeVisible({ timeout: 20_000 });
    await queueCard.getByRole("button", { name: /review request/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Status history")).toBeVisible();
    const detailText = await dialog.innerText();
    const category = CATEGORY_NAMES.find((name) => detailText.includes(name)) ?? "";

    await dialog.locator("#review-reason").fill("Lifecycle E2E review");
    await dialog.getByRole("button", { name: /start review/i }).click();
    await expect(page.getByText(/is now Under Review/i)).toBeVisible({ timeout: 20_000 });

    await dialog.getByRole("button", { name: /assign work/i }).click();
    const teamOptions = await page.locator("#assignment-team option").allTextContents();
    const teamIndex = teamOptions.findIndex((label) => category && label.includes(category));
    await page.locator("#assignment-team").selectOption({ index: teamIndex > 0 ? teamIndex : 1 });
    await expect(page.locator("#assignment-technician option").nth(1)).toBeAttached({ timeout: 15_000 });
    const technicianName = ((await page.locator("#assignment-technician option").nth(1).textContent()) ?? "").trim();
    await page.locator("#assignment-technician").selectOption({ index: 1 });
    await page.locator('[role="dialog"] button[type="submit"]').last().click();
    await expect(page.locator('[role="dialog"]')).toBeHidden({ timeout: 20_000 });

    // ---------- Stage C: Technician works ----------
    await page.evaluate(() => sessionStorage.clear());
    await login(page, technician);
    const techCard = page.locator("article").filter({ hasText: reference }).first();
    await expect(techCard).toBeVisible({ timeout: 20_000 });
    await techCard.getByRole("button", { name: /^accept/i }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: /accept assignment/i }).click();
    await expect(page.getByText(/accepted/i).first()).toBeVisible({ timeout: 20_000 });

    const acceptedCard = page.locator("article").filter({ hasText: reference }).first();
    await acceptedCard.getByRole("button", { name: /details/i }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.locator("#tech-work-note").fill("Lifecycle work progress note");
    await page.getByRole("button", { name: /submit work update/i }).click();
    await expect(page.getByText(/work update recorded/i)).toBeVisible({ timeout: 20_000 });

    await page.locator("#tech-resolution-problem").fill("Lifecycle problem identified");
    await page.locator("#tech-resolution-work").fill("Lifecycle work completed");
    await page.locator("#tech-resolution-outcome").fill("Lifecycle outcome achieved");
    await page.getByRole("button", { name: /submit resolution/i }).click();
    await expect(page.getByText(/resolution submitted for review/i)).toBeVisible({ timeout: 20_000 });

    // ---------- Stage D: Coordinator approves ----------
    await page.evaluate(() => sessionStorage.clear());
    await login(page, coordinator);
    const reviewRow = page.locator("#resolution-review tr").filter({ hasText: reference }).first();
    await expect(reviewRow).toBeVisible({ timeout: 20_000 });
    await reviewRow.getByRole("button", { name: /review/i }).click();
    const reviewDialog = page.getByRole("dialog");
    await expect(reviewDialog.getByText(/lifecycle outcome achieved/i).first()).toBeVisible({ timeout: 20_000 });
    await reviewDialog.getByRole("button", { name: /^approve$/i }).first().click();
    await expect(reviewDialog.getByText(/approved/i).first()).toBeVisible({ timeout: 20_000 });

    // ---------- Stage E: Student verifies ----------
    await page.evaluate(() => sessionStorage.clear());
    await login(page, student);
    const finalCard = page.locator("article").filter({ hasText: reference }).first();
    await expect(finalCard).toBeVisible({ timeout: 20_000 });
    await expect(finalCard.getByText(/resolved/i).first()).toBeVisible({ timeout: 20_000 });
  });
});
