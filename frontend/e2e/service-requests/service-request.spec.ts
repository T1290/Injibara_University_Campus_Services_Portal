import { test, expect, accountFor, login } from "../fixtures/auth";

/**
 * Browser-level service request tests for the requester workflow.
 * Tests that write data are gated behind E2E_ALLOW_MUTATIONS because the
 * running E2E backend must first be verified to point at the dedicated test
 * database (never the development database).
 */
const MUTATION_GATE = 'E2E_ALLOW_MUTATIONS must be "true" with an isolated E2E backend on the test database';

test.describe("Service requests - requester", () => {
  test("required-field validation rejects an incomplete submission", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "STUDENT"));

    await page.getByRole("button", { name: "New request" }).click();
    await expect(page.getByRole("heading", { name: /submit a service request/i })).toBeVisible();

    // The form correctly blocks submission until required fields are valid.
    await expect(page.getByRole("dialog").getByRole("button", { name: /^submit request$/i })).toBeDisabled();
  });

  test("search with no matches shows the empty state", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "STUDENT"));

    await page.getByPlaceholder(/search reference, title, or location/i).fill(`no-match-${Date.now()}`);
    await expect(page.getByText(/no service requests found/i)).toBeVisible();
  });

  test("status filter reloads the list without errors", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "STUDENT"));

    const statusFilter = page.getByRole("combobox", { name: /filter by status/i });
    await statusFilter.selectOption("SUBMITTED");
    await expect(page.getByText(/something went wrong|cannot reach/i)).toHaveCount(0);
    await statusFilter.selectOption("");
  });

  test("student submits a request and sees it in their list", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    test.skip(process.env.E2E_ALLOW_MUTATIONS !== "true", MUTATION_GATE);
    await login(page, accountFor(accounts, "STUDENT"));

    const title = `E2E request ${Date.now()}`;
    await page.getByRole("button", { name: "New request" }).click();
    await page.locator("#student-request-title").fill(title);
    await page.locator("#student-request-description").fill("Created by the Playwright service request test.");
    await page.locator("#student-request-category").selectOption({ index: 1 });
    await page.locator("#student-request-location-text").fill("Block A, room 101");

    await page.getByRole("dialog").getByRole("button", { name: /^submit request$/i }).click();
    await expect(page.getByText(/your service request was submitted/i)).toBeVisible();
    await expect(page.getByText(title).first()).toBeVisible();
  });

  test("student opens their request details", async ({ page, accounts }) => {
    test.skip(accounts.length === 0, "E2E_ACCOUNTS is not configured");
    await login(page, accountFor(accounts, "STUDENT"));

    const viewButton = page.getByRole("button", { name: /view request/i }).first();
    test.skip((await viewButton.count()) === 0, "No service request exists for this account");
    await viewButton.click();
    await expect(page.getByRole("heading", { name: /request details and status history/i })).toBeVisible();
    await expect(page.getByText(/status history/i)).toBeVisible();
  });
});
