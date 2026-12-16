import { expect, test } from "@playwright/test";

test("a ready task explains paused time and can advance one working day", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page
    .locator(".case-card")
    .filter({ hasText: "Sensor prototype delivery" })
    .getByRole("button", { name: "Begin", exact: true })
    .click();
  await page.getByRole("button", { name: "Board Aster Works" }).click();
  await expect(page.locator(".task-list-foot")).toContainText(
    "Ready activities start when you continue the calendar.",
  );
  const task = page
    .locator(".task-list")
    .getByRole("button", { name: /^Agree requirements/ });
  await expect(task).toContainText("0/2d");
  await task.click();
  const station = page.getByRole("dialog", { name: "Project station" });
  await expect(station).toContainText("Waiting for calendar advancement");
  await station
    .getByRole("button", { name: "Advance one working day" })
    .click();
  await expect(task).toContainText("1/2d");
  await expect(page.locator(".ship-day")).toContainText("Working day 1");
  await task.click();
  await station
    .getByRole("button", { name: "Advance one working day" })
    .click();
  await expect(task.getByText("Complete", { exact: true })).toBeVisible();
  await expect(page.locator(".ship-day")).toContainText("Working day 2");
  await task.click();
  await expect(
    station.getByRole("button", { name: "Advance one working day" }),
  ).toHaveCount(0);
  await station.getByRole("button", { name: "Close", exact: true }).click();
  await page
    .getByRole("button", { name: "Open project calendar", exact: true })
    .click();
  await expect(page.locator(".career-calendar")).toBeVisible();
  expect(errors).toEqual([]);
});
