import { test, expect } from "@playwright/test";
test("customizing a case preserves dependencies and exposes rule fields", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Review case" }).nth(1).click();
  await page.getByRole("button", { name: "Customize a copy" }).click();
  await expect(
    page.getByLabel("Activity 1 name", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Daily overhead").fill("15");
  await page.locator("#case-events summary").first().click();
  await page.getByLabel("Event name").first().fill("Team availability");
  await page.getByRole("button", { name: "Advanced JSON" }).click();
  const value = JSON.parse(
    await page.locator(".import-panel textarea").first().inputValue(),
  );
  expect(value.overheadCents).toBe(1500);
  expect(value.events[0].title).toBe("Team availability");
  expect(
    value.tasks.find((t: { id: string }) => t.id === "K").predecessors[0],
  ).toMatchObject({ type: "SS", lagDays: 1 });
  expect(value.events[0].options[1].reserveEarly).toBe(true);
});
test("learning mode hides triggers and allows qualified cover before the event", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: true });
  await button("Begin").nth(1).click();
  await button("Board Aster Works").click();
  await button("Risks").click();
  await expect(
    page.getByText("Developer unavailable", { exact: true }),
  ).toHaveCount(0);
  await page.getByLabel(/Instructor view/).check();
  await expect(
    page.getByText("Developer unavailable", { exact: true }),
  ).toBeVisible();
  await page.getByLabel(/Instructor view/).uncheck();
  await button(/Reserve qualified cover/).click();
  await expect(
    page.getByText("Hire temporary cover", { exact: true }),
  ).toBeVisible();
  await button("Calendar").click();
  await button("Continue").click();
  await expect(page.getByRole("dialog")).toContainText("Training venue");
});

test("a priority survives reload and a concession requires approval", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: true });
  await button("Begin").first().click();
  await button("Board Aster Works").click();
  await button(/^Design enclosure/).click();
  await button(/Prioritize.*20.*23/).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await button(/^Design enclosure/).click();
  await expect(page.getByRole("dialog")).toContainText("First in line");
  await button("Close").click();
  await button("Calendar").click();
  await button("Continue").click();
  await button(/Accept the delay/).click();
  await button("Confirm decision").click();
  await button("Continue").click();
  await button(/Accept the wider tolerance/).click();
  await expect(button("Confirm decision")).toBeDisabled();
  await button(/Request approval/).click();
  await button(/Record approval/).click();
  await button("Confirm decision").click();
  await button("Reports").click();
  await expect(
    page.getByText(/Original sensor accuracy · Approved concession/),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Warranty exposure after closure" }),
  ).toBeVisible();
});

test("staffing rules round-trip through the table and JSON, then apply to a saved case", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("Import your project").click();
  await page.locator("input[type=file]").setInputFiles({
    name: "autonomous.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "id,name,duration,cost,resources\nA,Automated build,4,100,Engineer\n",
    ),
  });
  await page.getByLabel("Budget ceiling").fill("100");
  await page.getByLabel("Deadline in working days").fill("4");
  const staffing = page.getByLabel("Activity 1 staffing after start");
  await expect(staffing).toHaveValue("required");
  await staffing.selectOption("independent");
  await button("Advanced JSON").click();
  await expect(page.getByLabel("Full case definition")).toHaveValue(
    /"autonomousAfterStart": true/,
  );
  await button("Table editor").click();
  await expect(staffing).toHaveValue("independent");
  await page.locator("#case-save input").check();
  await button("Save reviewed case").click();
  const card = page.locator(".case-card").filter({ hasText: "autonomous" });
  await expect(card).toBeVisible();
  await page.reload();
  await card.getByText("Begin").click();
  await button("Board Aster Works").click();
  await button("Resources").click();
  await page.getByText("Schedule availability", { exact: true }).click();
  await page.locator('input[name="start"]').fill("2");
  await page.getByLabel("Continue active work").check();
  await button("Save availability").click();
  await expect(page.locator(".learning")).toContainText("D4 → D4");
});

test("switching sources in French clears the previous budget and staffing rules", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("Local AI and settings").click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("fr");
  await button("Fermer").click();
  await button("Importer votre projet").click();
  await button("Créer un cas manuellement").click();
  const budget = page.getByLabel("Plafond budgétaire");
  await budget.fill("4200");
  const staffing = page.getByLabel("Activité 1 · personnel après démarrage");
  await staffing.selectOption({ label: "Autonome après démarrage" });
  await button("Changer de source").click();
  await button("Créer un cas manuellement").click();
  await expect(budget).toHaveValue("");
  await expect(staffing).toHaveValue("required");
  await expect(staffing).toContainText("Personnel requis");
});
