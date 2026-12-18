import { test, expect } from "@playwright/test";

test("inspect the schedule and dependencies from Activities", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator(".case-card")
    .filter({ hasText: "Sensor prototype delivery" })
    .getByRole("button", { name: "Begin", exact: true })
    .click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Board Aster Works").click();
  await button("Activities").click();
  await button("Gantt chart").click();
  const gantt = page.getByRole("region", { name: "Gantt chart", exact: true });
  await expect(gantt.locator(".gantt-track .baseline-key")).toHaveCount(12);
  await gantt
    .getByRole("button", { name: /Agree requirements.*D1–D2/ })
    .click();
  await button("Advance one working day").click();
  await expect(gantt.locator(".gantt-track .active")).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Network diagram").click();
  const map = page.locator(".network-map");
  await expect(map.locator("button")).toHaveCount(12, { timeout: 30000 });
  // Horizontal connections have zero bounding-box height.
  const lengths = await map
    .locator("polyline")
    .evaluateAll((edges) => edges.map((edge) => edge.getTotalLength()));
  expect(lengths.length).toBeGreaterThan(0);
  expect(Math.min(...lengths)).toBeGreaterThan(0);
  await expect(map).toBeInViewport({ ratio: 0.99 });
  await button("Reset zoom").click();
  await button("Zoom out").click();
  await expect(button("Reset zoom")).toHaveText("80%");
  await button("Fit diagram").click();
  await expect(map).toBeInViewport({ ratio: 0.99 });
  await button("Reset zoom").click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  const assembly = map.getByRole("button", { name: /Assemble prototype/ });
  await assembly.focus();
  await page.keyboard.press("Enter");
  const station = page.getByRole("dialog", { name: "Project station" });
  await expect(station).toContainText(
    "Receive and check components, Implement firmware",
  );
  await station.getByRole("button", { name: "Close" }).click();
  await button("Table").click();
  await expect(page.getByRole("row")).toHaveCount(13);
});
