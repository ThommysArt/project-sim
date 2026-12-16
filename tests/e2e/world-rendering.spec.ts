import { expect, test, type Page } from "@playwright/test";

async function expectWorldDrawn(page: Page) {
  await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible();
  await expect
    .poll(() =>
      page.locator(".ship-canvas canvas").evaluate((element) => {
        const canvas = element as HTMLCanvasElement;
        const context = canvas.getContext("2d");
        if (!context) return 0;
        const pixels = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        ).data;
        const colors = new Set<string>();
        for (let i = 0; i < pixels.length; i += 400)
          colors.add(`${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`);
        return colors.size;
      }),
    )
    .toBeGreaterThan(100);
}

test("the world stays drawn through completion, tab switches, resize, and reload", async ({
  page,
}) => {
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
  // Completed projects still have a world to explore: every task department is
  // sealed, but the player can keep walking south through the Client Meeting
  // Room, the one department this project never used.
  await page.keyboard.down("s");
  try {
    await expect(page.locator(".ship-room")).toContainText(
      "Client Meeting Room",
      { timeout: 15000 },
    );
  } finally {
    await page.keyboard.up("s");
  }
  expect(errors).toEqual([]);
});
