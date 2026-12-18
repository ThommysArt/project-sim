import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import Papa from "papaparse";

test("region, explicit preference and imported prices retain the right scale across reload and downloads", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await page.goto("/");
  await button("Local AI and settings").click();
  await page
    .getByRole("combobox", { name: "Region", exact: true })
    .selectOption("JP");
  const preference = page.getByLabel("New project currency");
  await expect(preference.locator('option[value=""]')).toContainText("JPY");
  await preference.selectOption("BRL");
  await button("Close").click();
  await page.reload();
  await button("Import your project").click();
  await button("Create a case manually").click();
  const currency = page.getByRole("combobox", {
    name: "Currency",
    exact: true,
  });
  await expect(currency).toHaveValue("BRL");
  await currency.selectOption("JPY");
  await expect(page.getByLabel("Budget ceiling")).toHaveAttribute("step", "1");
  await button("Change source").click();
  const upload = (rows: string) =>
    page.locator('input[type="file"]').setInputFiles({
      name: "Precision.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id,name,duration,cost,currency\n" + rows),
    });
  await upload("A,First,1,1,JPY\nB,Second,1,2,USD\n");
  await expect(page.getByRole("alert")).toContainText("Multiple currencies");
  await upload("A,Build,3,12.345,KWD\n");
  await expect(currency).toHaveValue("KWD");
  await expect(page.getByLabel("Activity 1 cost")).toHaveAttribute(
    "step",
    "0.001",
  );
  // This test is about precision, not decisions: drop the suggested one.
  await page.locator("#case-events summary").first().dispatchEvent("click");
  await page
    .getByRole("button", { name: "Remove event" })
    .dispatchEvent("click");
  await page.getByLabel("Budget ceiling").fill("20.001");
  await page.getByLabel("Daily overhead").fill("0.001");
  await page.getByLabel("Deadline in working days").fill("3");
  await button("Advanced JSON").click();
  expect(
    JSON.parse(await page.getByLabel("Full case definition").inputValue()),
  ).toMatchObject({
    currency: "KWD",
    minorPerUnit: 1000,
    overheadCents: 1,
    budgetCents: 20001,
    tasks: [{ costCents: 12345 }],
  });
  await button("Table editor").click();
  await expect(page.getByLabel("Activity 1 cost")).toHaveValue("12.345");
  await button("Save reviewed case").click();
  const card = page.locator(".case-card").filter({ hasText: "Precision" });
  await expect(card).toContainText(/KWD\s*20\.001/);
  await page.reload();
  await card.getByText("Begin").click();
  await button("Board Aster Works").click();
  await button("Calendar").click();
  await button("Continue").click();
  await button("Review debrief").click();
  await expect(page.locator(".report-metrics")).toContainText(/KWD\s*12\.348/);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button("History CSV").click(),
  ]);
  const csv = Papa.parse<Record<string, string>>(
    await readFile(await download.path(), "utf8"),
    { header: true },
  );
  expect(csv.data[0]).toMatchObject({
    currency: "KWD",
    minor_per_unit: "1000",
  });
});

test("changing draft precision preserves payments, negative adjustments and risks", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("Import your project").click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "draft.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("id,name,duration,cost\nA,Build,4,125.45\n"),
  });
  await page.getByLabel("Budget ceiling").fill("200");
  await page.getByLabel("Deadline in working days").fill("5");
  // Drop the suggested decision before adding a hand-written one.
  await page.locator("#case-events summary").first().dispatchEvent("click");
  await page
    .getByRole("button", { name: "Remove event" })
    .dispatchEvent("click");
  await button("Add event").click();
  await page.locator("#case-events summary").click();
  await page.getByLabel("Direct payment (EUR)").first().fill("1.23");
  await button("Add activity change").click();
  await page.getByLabel("Cost ± (EUR)").fill("-2.34");
  await button("Add conditional risk").click();
  await page.getByLabel("Direct payment (EUR)").nth(1).fill("3.45");
  await page
    .getByRole("combobox", { name: "Currency", exact: true })
    .selectOption("KWD");
  await expect(page.getByLabel("Direct payment (KWD)").first()).toHaveValue(
    "1.23",
  );
  await expect(page.getByLabel("Cost ± (KWD)")).toHaveValue("-2.34");
  await button("Advanced JSON").click();
  const project = JSON.parse(
    await page.getByLabel("Full case definition").inputValue(),
  );
  expect(project.events[0].options[0]).toMatchObject({
    effects: {
      immediateCostCents: 1230,
      taskChanges: [{ costDeltaCents: -2340 }],
    },
    risk: { effects: { immediateCostCents: 3450 } },
  });
  expect(project.tasks[0].costCents).toBe(125450);
});

test("legacy yen documents keep hundredths when edited or saved", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await page.goto("/");
  await button("Import your project").click();
  const project = {
    id: "legacy-yen",
    title: "Legacy yen",
    currency: "JPY",
    deadlineDays: 4,
    budgetCents: 12345,
    resources: [],
    tasks: [{ id: "A", name: "Test", duration: 2, costCents: 1234 }],
  };
  await page.locator('input[type="file"]').setInputFiles({
    name: "case.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await button("Table editor").click();
  await expect(page.getByLabel("Activity 1 cost")).toHaveValue("12.34");
  await expect(page.getByLabel("Budget ceiling")).toHaveValue("123.45");
  await button("Advanced JSON").click();
  const json = page.getByLabel("Full case definition");
  const original = await json.inputValue();
  await json.fill(JSON.stringify({ ...project, minorPerUnit: 1 }));
  await button("Table editor").click();
  await expect(page.getByRole("alert")).toContainText("cannot be changed");
  await json.fill(original);
  await button("Table editor").click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await button("Save reviewed case").click();
  await expect(
    page.locator(".case-card").filter({ hasText: "Legacy yen" }),
  ).toContainText(/JPY\s*123\.45/);
});

test("the localized selectors stay inside the phone viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("Local AI and settings").click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("fr");
  const preference = page.getByLabel("Devise des nouveaux projets");
  await preference.selectOption("XAF");
  await expect(preference).toBeInViewport({ ratio: 1 });
  await button("Fermer").click();
  await button("Importer votre projet").click();
  await button("Créer un cas manuellement").click();
  const select = page.locator(".project-fields select").first();
  await expect(select).toHaveValue("XAF");
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    const box = await select.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
