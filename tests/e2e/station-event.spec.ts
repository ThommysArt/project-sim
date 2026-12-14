import { test, expect } from "@playwright/test";

test("the affected station reopens its pending decision", async ({ page }) => {
  await page.goto("/");
  await page
    .locator(".case-card")
    .filter({ hasText: "Sensor prototype delivery" })
    .getByRole("button", { name: "Begin", exact: true })
    .click();
  await page.getByRole("button", { name: "Board Aster Works" }).click();
  const views = page.getByRole("navigation", { name: "Project views" });
  await views.getByRole("button", { name: "Calendar" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const event = page.getByRole("dialog", { name: "Project event" });
  await event.getByRole("button", { name: "Close", exact: true }).click();
  await views.getByRole("button", { name: "Aster Works" }).click();
  const tasks = page.locator(".task-list");
  await tasks.getByRole("button", { name: /^Implement firmware/ }).click();
  const station = page.getByRole("dialog", { name: "Project station" });
  await expect(
    station.getByRole("button", { name: "Open project calendar" }),
  ).toBeVisible();
  await station.getByRole("button", { name: "Close", exact: true }).click();
  await tasks.getByRole("button", { name: /^Obtain components/ }).click();
  await station
    .getByRole("button", { name: "Review pending decision" })
    .click();
  await expect(event).toContainText("Components delayed");
});
