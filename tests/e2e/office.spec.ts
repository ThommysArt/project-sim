import { test, expect } from "@playwright/test";
import { crises } from "../../packages/world/src/crises";

test("the manager meets colleagues, upgrades the office and handles all three shifts", async ({
  page,
}) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto("/");
  const button = (name: string | RegExp) => page.getByRole("button", { name });
  await button(/^Begin$/)
    .first()
    .click();
  await button("Board Aster Works").click();
  await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible({
    timeout: 30000,
  });
  await button("Talk to Ruth").click();
  await button("Check in").click();
  await expect(page.locator(".wallet button").nth(2)).toHaveText("325");
  await button("Back to office").click();
  await button("Hire staff").click();
  await button(/Buy/).click();
  await expect(button(/Talk to Amir/)).toBeVisible({ timeout: 10000 });
  for (let i = 0; i < crises.length; i++) {
    if (i % 4 === 0) await button(/^(Start|Next) shift/).click();
    const crisis = crises[i];
    await page
      .locator(".crisis-list")
      .getByRole("button", { name: new RegExp(crisis.warning) })
      .click();
    await expect(page.getByRole("dialog")).toContainText(crisis.question);
    await button("Ask for advice").click();
    await expect(page.getByRole("dialog")).toContainText(crisis.advice);
    const choice = crisis.choices[0];
    for (let n = 0; n < choice.steps; n++) await button(choice.label).click();
    await expect(page.getByRole("dialog")).toContainText(choice.result);
    await button("Back to office").click();
    if (i === 0) {
      await page.reload();
      await expect(page.locator(".crisis-list button")).toHaveCount(3);
      await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible({
        timeout: 30000,
      });
    }
  }
  await button("Stats").click();
  await expect(page.locator(".office-metrics")).toContainText("Resolved 12");
  await page.keyboard.press("Escape");
  await expect(page.locator(".ship-day")).toHaveText("Working day 0");
  expect(errors).toEqual([]);
});

test("a narrow screen without WebGL still has the staff directory and project views", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...args: unknown[]
    ) {
      return kind === "webgl2"
        ? null
        : Reflect.apply(original, this, [kind, ...args]);
    } as typeof original;
  });
  await page.goto("/");
  const button = (name: string | RegExp) => page.getByRole("button", { name });
  await button(/^Begin$/)
    .first()
    .click();
  await button("Board Aster Works").click();
  await expect(page.getByText(/3D view unavailable/)).toBeVisible();
  await button("Station map").click();
  await button("Server Room").click();
  await expect(page.getByRole("dialog", { name: "Nico" })).toBeVisible();
  await button("Back to office").click();
  await button(/^Calendar$/).click();
  await expect(page.locator(".career-calendar")).toBeVisible();
});
