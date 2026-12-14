import { test, expect } from "@playwright/test";

test("teaching case: ship, event, calendar, final report, persistence and replay", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByText("Sensor prototype delivery", { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "/tmp/aspen-lobby.png", fullPage: true });
  await page
    .locator(".case-card")
    .filter({ hasText: "Sensor prototype delivery" })
    .getByRole("button", { name: "Begin", exact: true })
    .click();
  await page.getByLabel("Project start date").fill("2026-11-25");
  await page.getByRole("button", { name: "Board Aster Works" }).click();
  await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible({
    timeout: 30000,
  });
  await expect(page.locator(".ship-canvas canvas")).toBeVisible();
  const assembly = page
    .locator(".task-list button")
    .filter({ hasText: /^Assemble prototype/ });
  await expect(assembly).toContainText(
    "Depends on Obtain components, Implement firmware",
  );
  await expect(page.locator(".task-list button").first()).toContainText(
    "No dependencies",
  );
  await page.screenshot({ path: "/tmp/aspen-ship.png" });
  await page.getByRole("button", { name: "Station map" }).click();
  await expect(page.locator(".map-plan .here")).toHaveText("Commons");
  await expect(page.locator(".map-plan img")).toHaveJSProperty(
    "complete",
    true,
  );
  await page.getByRole("button", { name: "Close map" }).click();
  // Clinic is directly south of Commons on the existing Aster Works grid.
  await page.keyboard.down("s");
  await expect(page.locator(".ship-room")).toHaveText("Clinic", {
    timeout: 15000,
  });
  await page.keyboard.up("s");
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await expect(page.locator(".career-calendar")).toBeVisible();
  await page.screenshot({ path: "/tmp/aspen-calendar.png" });
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Project event" }),
  ).toBeVisible();
  await expect(
    page.getByText("Components delayed", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Accept the delay/ }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await expect(
    page.getByRole("dialog", { name: "Project event" }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Completed", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Project debrief", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".report-metrics")).toContainText("22");
  await expect(page.locator(".report-metrics")).toContainText("6,800");
  await page.screenshot({ path: "/tmp/aspen-report.png", fullPage: true });
  await page.reload();
  await expect(assembly).toContainText(
    "Obtain components (complete), Implement firmware (complete)",
  );
  await expect(page.locator(".ship-canvas canvas")).toBeVisible({
    timeout: 30000,
  });
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-metrics")).toContainText("22");
  await page.getByRole("button", { name: "Replay case", exact: true }).click();
  await expect(page.locator(".career-calendar")).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: /Expedite the shipment/ }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-metrics")).toContainText("19");
  await expect(page.locator(".report-metrics")).toContainText("7,400");
  expect(errors).toEqual([]);
});

test("CSV import: review missing values, save, and run", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Import your project" }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "import-verification.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "id,name,duration,cost,predecessors,resources\nA,Review source,1,100,,Analyst\nB,Complete validation,1,200,A,Analyst\n",
    ),
  });
  await expect(page.getByLabel("Project name", { exact: true })).toBeVisible();
  await page.getByLabel("Budget ceiling").fill("400");
  await page.getByLabel("Deadline in working days").fill("3");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save reviewed case" }).click();
  const card = page
    .locator(".case-card")
    .filter({ hasText: "import-verification" });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Begin", exact: true }).click();
  await page.getByRole("button", { name: "Board Aster Works" }).click();
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-metrics")).toContainText("300");
});

test("mobile case selection and calendar fit the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .locator(".case-card")
    .filter({ hasText: "Laboratory workstation installation" })
    .getByRole("button", { name: "Begin", exact: true })
    .click();
  await page.getByRole("button", { name: "Board Aster Works" }).click();
  await expect(
    page.locator(".ship-screen").getByRole("button", { name: /calendar/i }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await expect(page.locator(".calendar-grid")).toBeVisible();
  await page.screenshot({ path: "/tmp/aspen-mobile.png", fullPage: true });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("table image: tiny OCR and local extraction produce reviewable source-backed rows", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Import your project" }).click();
  await page
    .locator("input[type=file]")
    .setInputFiles("tests/fixtures/printed-project.png");
  await expect(page.getByLabel("Activity 1 name")).toHaveValue(
    "Design electronics",
    { timeout: 60000 },
  );
  await expect(page.getByLabel("Activity 2 name")).toHaveValue(
    "Build prototype",
  );
  await expect(page.getByLabel("Activity 1 duration")).toHaveValue("3");
  await expect(page.getByLabel("Activity 1 cost")).toHaveValue("900");
  await expect(page.getByLabel("Activity 1 ID")).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Save reviewed case" }),
  ).toBeDisabled();
});
