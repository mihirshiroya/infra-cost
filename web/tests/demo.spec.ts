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
test("review savings and budgets", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Reset demo").click();
  const resetScan = page.waitForResponse((r) => r.url().endsWith("/scans"));
  await button("Confirm reset").click();
  await resetScan;
  await expect(page.locator(".hero b")).toHaveText("$132.50");
  await button("Savings").click();
  await page.getByLabel("Select AWS dev").check();
  await page.getByLabel("Select Azure archive").check();
  await expect(page.locator(".hero b")).toHaveText("$39.00");
  await expect(page.locator(".hero strong")).toHaveText("$226.00");
  await button("Budgets").click();
  await expect(page.getByText(/15.00 over forecast/)).toBeVisible();
  await button("Acknowledge").click();
  await expect(page.getByText("Acknowledged")).toBeVisible();
  await page.reload();
  await page.getByLabel("team", { exact: true }).selectOption("Labs");
  await expect(page.locator("tbody tr")).toHaveCount(3);
  await button("Budgets").click();
  await expect(page.getByText("Acknowledged")).toBeVisible();
  const scan = page.waitForResponse((r) => r.url().endsWith("/scans"));
  await page.getByText(/Scan now/).click();
  await scan;
  await expect(page.getByText("Acknowledged")).toBeVisible();
  await page.getByLabel("global limit").fill("300");
  await button("Save global").click();
  await expect(page.getByText("No active alerts")).toBeVisible();
});

test("allocation drilldown and filtered export", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "By team" }).click();
  await page.getByRole("button", { name: /Labs.*37.50/ }).click();
  await expect(page.locator("tbody tr")).toHaveCount(3);
  const download = page.waitForEvent("download");
  await page.getByText("Export CSV").click();
  const file = await download;
  const content = await (await file.createReadStream()).toArray();
  const csv = Buffer.concat(content).toString();
  expect(csv.split("\r\n")).toHaveLength(4);
  expect(csv).toContain("AWS dev");
  expect(csv).not.toContain("AWS web");
});

test("mobile navigation and viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator(".metrics").waitFor();
  for (const name of ["Inventory", "Savings", "Budgets", "Overview"]) {
    await page.getByRole("button", { name: "Navigation" }).click();
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator("main")).toBeVisible();
    expect(
      await page
        .locator("main")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
});
