import { test, expect } from "@playwright/test";
test("inventory and overview", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Scan now", { exact: false }).click();
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(6);
  await expect(
    page.getByText("$132.50", { exact: true }).first(),
  ).toBeVisible();
  await page.getByLabel("provider", { exact: true }).selectOption("aws");
  await page.getByLabel("type", { exact: true }).selectOption("disk");
  await expect(rows).toHaveCount(1);
  await expect(page.locator(".hero b")).toHaveText("$5.00");
  await page.getByText("Clear filters").click();
  await expect(rows).toHaveCount(6);
  await page.getByText("AWS dev", { exact: true }).click();
  await expect(page.locator(".sample")).toHaveCount(7);
});
