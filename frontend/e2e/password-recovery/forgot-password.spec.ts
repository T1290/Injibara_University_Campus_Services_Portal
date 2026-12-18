import { test, expect } from "@playwright/test";

test.describe("Forgot Password", () => {
  test("reason dropdown drives the message field", async ({ page }) => {
    await page.goto("/forgot-password");
    const reason = page.locator("#forgot-reason");
    const message = page.locator("#forgot-message");

    await expect(reason.locator("option")).toHaveCount(8);
    await reason.selectOption({ label: "I forgot my password." });
    await expect(message).toHaveValue(/forgot my password/i);

    await reason.selectOption({ label: "My password is not being accepted." });
    await expect(message).toHaveValue(/not being accepted/i);
    await expect(message).not.toHaveValue(/forgot my password/i);

    await reason.selectOption({ label: "Other (I want to explain my situation)." });
    await expect(message).toHaveValue("");

    await message.fill("Custom explanation typed by the test.");
    await expect(message).toHaveValue("Custom explanation typed by the test.");
  });

  test("unknown address receives the generic confirmation", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByLabel(/university email or university id/i).fill(`nobody.${Date.now()}@inu.edu.et`);
    await page.getByRole("button", { name: /send reset link/i }).click();

    const confirmation = page.getByRole("status");
    await expect(confirmation).toContainText(
      /if an active account matches, a reset link has been sent\./i,
    );
    await expect(confirmation).toContainText(/spam or junk folder/i);
  });
});
