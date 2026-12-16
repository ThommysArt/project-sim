import { test, expect } from "@playwright/test";
test("keyboard investigation preserves the selected issue and scroll position on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: true }).first();
  const enter = async (name: string | RegExp) => {
    const target = button(name);
    await target.focus();
    await page.keyboard.press("Enter");
  };
  await enter("Begin");
  await page.getByLabel("Replay seed").fill("5");
  await enter("Board Aster Works");
  await enter("Calendar");
  await enter("Continue");
  const panel = page.locator(".investigation");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveCSS("width", "390px");
  await expect(page.locator(".ops-skip")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await enter(/Use a substitute component/);
  await button("Buyer").focus();
  const top = await panel.evaluate((el) => el.scrollTop);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(button("Engineering")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(/Use a substitute component/)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await panel.evaluate((el) => el.scrollTop)).toBe(top);
  await expect(panel).toContainText("20%");
  await enter("Request approval from Nia");
  await enter(/Record approval/);
  await expect(panel).toContainText("Approval received");
  await enter("Confirm decision");
  await expect(panel).toHaveCount(0);
  await enter("Continue");
  await expect(panel).toContainText("2 working days later");
  await enter("Review supplier execution");
  await enter(/Risk realized/);
  await expect(panel).toContainText("Compatibility failed");
  await expect(panel).toContainText("2 working days later");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await enter("Close");
  await expect(panel).toHaveCount(0);
});

test("the laboratory uses the same investigation view without supplier-specific controls", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: true });
  await button("Begin").nth(2).click();
  await button("Board Aster Works").click();
  await expect(page.locator(".ops-board")).toBeVisible();
  await button("Calendar").click();
  await button("Continue").click();
  const panel = page.locator(".investigation");
  await expect(panel).toContainText("Layout disputed by the safety officer");
  await button(/Revise the layout/).click();
  await button("Confirm decision").click();
  await button(/Latest changes/).click();
  await expect(panel).toContainText("Work complete");
  await expect(panel).not.toContainText("substitute component");
});
