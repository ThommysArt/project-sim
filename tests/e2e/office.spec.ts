import { test, expect } from "@playwright/test";
import { crises } from "../../packages/world/src/crises";

test("the manager meets colleagues, opts into minor issues and handles all three shifts", async ({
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
    .nth(1)
    .click();
  await button("Board Aster Works").click();
  await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible({
    timeout: 30000,
  });
  const budget = page.locator(".wallet");
  await expect(budget).toContainText(/Budget\s*10\s500\s*€/);
  await expect(budget).toContainText(/Spent\s*0\s*€/);
  await expect(button("Project team")).toBeVisible();
  await expect(button("Assign staff")).toHaveCount(0);
  await expect(button("Office mini-game upgrades")).toHaveCount(0);
  await expect(button(/^Start shift|Shift stats/)).toHaveCount(0);
  await button("Project team").click();
  await expect(page.getByRole("heading", { name: /Resources/i })).toBeVisible();
  await button(/^Aster Works$/).click();
  await button("Settings").click();
  await page.getByLabel("Minor office problems").selectOption("4");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await button("Talk to Nico").click();
  await button("Check in").click();
  await expect(page.getByRole("dialog")).toContainText(
    "Thanks for checking in!",
  );
  await button("Back to office").click();
  await expect(button(/upgrade|Assign Amir|Office clock speed/i)).toHaveCount(
    0,
  );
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
  await button("Shift stats").click();
  await expect(page.locator(".office-metrics")).toContainText("Resolved 12");
  await page.keyboard.press("Escape");
  await expect(page.locator(".ship-day")).toHaveText("Working day 0");
  await expect(budget).toContainText(/Remaining\s*10\s500\s*€/);
  await expect(budget).not.toContainText(/gems|[$]/i);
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
  await page
    .locator(".map-plan")
    .getByRole("button", { name: /Engineering/ })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Project station" }),
  ).toContainText("Nico");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await button(/^Calendar$/).click();
  await expect(page.locator(".career-calendar")).toBeVisible();
});

test("the HR decision posts the planned cover cost to the office and Budget", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string | RegExp) => page.getByRole("button", { name });
  await page
    .locator(".case-card")
    .filter({ hasText: "Small service data migration" })
    .getByRole("button", { name: "Begin", exact: true })
    .click();
  await button("Board Aster Works").click();
  await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible({
    timeout: 30000,
  });
  const wallet = page.locator(".wallet");
  await expect(wallet).toContainText(/Budget\s*10\s500\s*€/);
  await button(/^Audit data and agree/).click();
  const advance = button("Advance one working day");
  const calendar = page
    .getByRole("dialog")
    .getByRole("button", { name: "Open project calendar" });
  const first = (await advance.boundingBox())!;
  expect(
    (await calendar.boundingBox())!.y - first.y - first.height,
  ).toBeGreaterThanOrEqual(15);
  await advance.click();
  await expect(page.locator(".world-layer.overnight")).toBeVisible();
  await expect(button("Skip transition")).toBeVisible();
  await expect(page.locator(".world-layer.overnight")).toHaveCount(0, {
    timeout: 10000,
  });
  await expect(wallet).toContainText(/Spent\s*200\s*€/);
  await button(/^Calendar$/).click();
  await button(/^Continue$/).click();
  const event = page.getByRole("dialog", { name: "Project event" });
  await expect(event).toContainText("Developer unavailable");
  await event.getByRole("button", { name: "Close", exact: true }).click();
  await button(/^Aster Works$/).click();
  await expect(
    page.locator('.npc-hit[data-alert="Decision required"]'),
  ).toHaveAttribute("data-name", "Mina");
  await expect(wallet).toContainText(/Spent\s*1\s900\s*€/);
  await expect(page.locator(".ship-tasks .major-issue")).toContainText(
    "Developer unavailable",
  );
  await button("Talk to Mina").click();
  await expect(page.getByRole("dialog")).toContainText("Mina");
  await expect(page.getByRole("dialog")).toContainText("Human Resources");
  await button("Review pending decision").click();
  await button(/Hire temporary cover/).click();
  await button("Confirm decision").click();
  await expect(wallet).toContainText(/Spent\s*2\s600\s*€/);
  await expect(wallet).toContainText(/Remaining\s*7\s900\s*€/);
  await expect(
    page.locator('.npc-hit[data-alert="Decision required"]'),
  ).toHaveCount(0);
  await wallet.getByRole("button", { name: /Spent/ }).click();
  await expect(
    page.getByRole("heading", { name: "Budget", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".workspace-panel")).toContainText(/2\s600\s*€/);
});
