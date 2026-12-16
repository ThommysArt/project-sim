import { expect, test, type Page } from "@playwright/test";

async function expectWorldDrawn(page: Page) {
  await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible();
  // Read the composited WebGL view, including after a buffer swap.
  const canvas = page.locator(".ship-canvas canvas");
  await expect(canvas).toBeVisible();
  await expect
    .poll(
      async () => {
        const png = await canvas.screenshot();
        return page.evaluate(async (data) => {
          const image = new Image();
          image.src = "data:image/png;base64," + data;
          await image.decode();
          const sample = document.createElement("canvas");
          const context = sample.getContext("2d")!;
          context.drawImage(image, 0, 0, 300, 150);
          const pixels = context.getImageData(80, 45, 140, 70).data;
          return new Set(new Uint32Array(pixels.buffer)).size;
        }, png.toString("base64"));
      },
      { timeout: 20000 },
    )
    .toBeGreaterThan(100);
}

test("the world stays drawn through completion, tab switches, resize, and reload", async ({
  page,
}) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page
    .locator(".case-card")
    .filter({ hasText: "Sensor prototype delivery" })
    .getByRole("button", { name: "Begin", exact: true })
    .click();
  await page.getByRole("button", { name: "Board Aster Works" }).click();
  await expectWorldDrawn(page);
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: /Accept the delay/ }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: /Extend the checks in-house/ })
    .click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: /Pay the team overtime/ }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Completed", exact: true }),
  ).toBeVisible();
  for (let i = 0; i < 5; i++) {
    await page
      .getByRole("button", { name: "Aster Works", exact: true })
      .click();
    await expectWorldDrawn(page);
    await expect(page.locator(".progress-shell b")).toHaveText("10/10");
    await page.getByRole("button", { name: "Calendar", exact: true }).click();
  }
  await page.getByRole("button", { name: "Aster Works", exact: true }).click();
  await page.setViewportSize({ width: 960, height: 600 });
  await expectWorldDrawn(page);
  await page.reload();
  await expectWorldDrawn(page);
  // Completed projects remain explorable, even in departments with completed tasks.
  await page.keyboard.down("w");
  try {
    await expect(page.locator(".ship-room")).toContainText(
      "Executive Management",
      { timeout: 15000 },
    );
  } finally {
    await page.keyboard.up("w");
  }
  expect(errors).toEqual([]);
});
