import { test, expect } from "@playwright/test";

test("the prototype starts with nine blocked activities that can still be inspected", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator(".case-card")
    .filter({ hasText: "Sensor prototype delivery" })
    .getByRole("button", { name: "Begin", exact: true })
    .click();
  await page.getByRole("button", { name: "Board Aster Works" }).click();
  const list = page.locator(".task-list");
  await expect(list.getByText("Blocked", { exact: true })).toHaveCount(9);
  await list.getByRole("button", { name: /^Assemble prototype/ }).click();
  const dialog = page.getByRole("dialog", { name: "Project station" });
  await expect(dialog).toContainText("Obtain components, Implement firmware");
  await expect(dialog).toContainText(
    "Blocked until all predecessors are complete",
  );
});

test("the final testing and acceptance dependencies are accessible from the task list", async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto("/");
  await page
    .locator(".case-card")
    .filter({ hasText: "Sensor prototype delivery" })
    .getByRole("button", { name: "Begin", exact: true })
    .click();
  await page.getByRole("button", { name: "Board Aster Works" }).click();
  const all = page.getByRole("button", { name: "View all 10 activities" });
  await expect(all).toBeInViewport();
  await all.click();
  const checks = page
    .getByRole("row")
    .filter({ hasText: "Run functional and calibration checks" });
  const acceptance = page
    .getByRole("row")
    .filter({ hasText: "Complete customer acceptance" });
  await expect(checks.getByRole("cell").nth(1)).toHaveText("F, E");
  await expect(acceptance.getByRole("cell").nth(1)).toHaveText("I");
  await acceptance.click();
  await expect(
    page.getByRole("dialog", { name: "Project station" }),
  ).toContainText("Blocked until all predecessors are complete");
});
