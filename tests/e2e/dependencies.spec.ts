import { test, expect } from "@playwright/test";

test("the prototype starts with six blocked activities that can still be inspected", async ({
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
  await expect(list.getByText("Blocked", { exact: true })).toHaveCount(6);
  await list.getByRole("button", { name: /^Assemble prototype/ }).click();
  const dialog = page.getByRole("dialog", { name: "Project station" });
  await expect(dialog).toContainText("Obtain components, Implement firmware");
  await expect(dialog).toContainText(
    "Blocked until all predecessors are complete",
  );
});
