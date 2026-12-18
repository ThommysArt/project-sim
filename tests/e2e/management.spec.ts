import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import Papa from "papaparse";
import { inspectPrint } from "./printReport";
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" }).first();
async function download(page: Page, name: string) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    button(page, name).click(),
  ]);
  return readFile(await file.path(), "utf8");
}
test("laboratory snapshot, ownership and A4 print reconcile with the downloaded evidence", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) => button(page, name).click();
  await page.getByRole("button", { name: "Review case" }).nth(2).click();
  const draft = await download(page, "Download draft charter");
  expect(draft).toContain("DRAFT");
  expect(draft).toContain("Approval pending");
  expect(draft).not.toContain("Revise the layout");
  await click("Close");
  await page.getByRole("button", { name: "Begin", exact: true }).nth(2).click();
  await click("Board Aster Works");
  await click("Resources");
  await page.getByText("Schedule availability", { exact: true }).click();
  await click("Save availability");
  await expect(page.locator(".learning")).toContainText("D20 → D22");
  await click("Reports");
  await expect(page.locator(".pm-summary")).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".pm-next")).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".pm-summary")).toContainText("D22");
  await page.locator("#report-register summary").click();
  await page.getByLabel("Accountable role").fill("Site lead");
  await page.getByLabel("Due day").fill("2");
  await page.getByLabel("Response or outcome").fill('=1+2, "café"');
  await click("Save follow-up");
  await expect(page.locator("#report-register .pm-actions")).toContainText(
    "Site lead",
  );
  await page.reload();
  await click("Reports");
  const json = JSON.parse(
    await download(page, "Export simulation data (JSON)"),
  );
  expect(json.meta.statusDay).toBe(0);
  expect(json.run.followUps[0].role).toBe("Site lead");
  expect(json.run.followUps[0].response).toBe('=1+2, "café"');
  const csv = Papa.parse<Record<string, string>>(
    await download(page, "History CSV"),
    { header: true },
  );
  expect(csv.errors).toEqual([]);
  expect(csv.data[0]).toMatchObject({
    forecast_before_day: "20",
    forecast_after_day: "22",
    direct_payment_minor: "",
    total_impact_minor: "0",
    run_id: json.meta.runId,
    generated_utc: json.meta.generated,
    response: '\'=1+2, "café"',
  });
  await click("View report");
  const text = await download(page, "Download Markdown");
  for (const word of [
    "Site lead",
    "D22",
    json.meta.runId,
    json.meta.generated,
    "Status report",
  ])
    expect(text).toContain(word);
  expect(text).not.toContain("Revise the layout");
  await inspectPrint(page, "Status report", "Appendix · history");
  await page.keyboard.press("Escape");
  await expect(button(page, "View report")).toBeFocused();
});
test("large chart fits, filters and prints a complete overdue and over-budget closure", async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.goto("/");
  const click = (name: string) => button(page, name).click();
  const project = {
    id: "wide",
    title: "Long programme",
    currency: "CAD",
    budgetCents: 1000,
    deadlineDays: 5,
    resources: [],
    governance: {
      milestones: "T8",
      need: "Replace equipment",
      manager: "Training lead",
    },
    tasks: Array.from({ length: 85 }, (_, i) => ({
      id: "T" + i,
      name: "Activity " + i,
      duration: 1,
      costCents: 100,
      predecessors: i ? ["T" + (i - 1)] : [],
    })),
  };
  await click("Import your project");
  await page
    .locator('input[type="file"]')
    .setInputFiles({
      name: "case.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(project)),
    });
  await page.getByRole("checkbox").check();
  await click("Save reviewed case");
  await page
    .locator(".case-card")
    .filter({ hasText: project.title })
    .getByText("Begin")
    .click();
  await click("Board Aster Works");
  await click("Activities");
  await click("Gantt chart");
  await click("Fit width");
  await expect(page.locator(".gantt-deadline")).toHaveCount(85);
  await page.getByLabel("Calendar dates").check();
  await expect(page.locator(".gantt-name").first()).toContainText(/20\d\d-/);
  await page.getByRole("combobox", { name: "Show" }).selectOption("drivers");
  await expect(page.locator(".gantt-name")).toHaveCount(85, { timeout: 30000 });
  await page.getByRole("combobox", { name: "Trace" }).selectOption("T8");
  await page.getByRole("combobox", { name: "Show" }).selectOption("links");
  await expect(page.locator(".gantt-name")).toHaveCount(3);
  await click("Network diagram");
  await expect(page.locator(".network-map button")).toHaveCount(85);
  await expect
    .poll(() =>
      page
        .locator(".schedule-scroll")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    )
    .toBeLessThanOrEqual(1);
  await page.getByRole("combobox", { name: "Trace" }).selectOption("T8");
  await page.getByRole("combobox", { name: "Show" }).selectOption("links");
  await expect(page.locator(".network-map .related")).toHaveCount(2);
  await click("Calendar");
  await click("Continue");
  await click("Review debrief");
  await click("View report");
  const md = await download(page, "Download Markdown");
  expect(md).toContain("Overdue");
  expect(md).toContain("Over budget");
  expect(md).toContain("Activity 84");
  await inspectPrint(page, "Closure report", "Activity 84 completed.");
  await page.keyboard.press("Escape");
  await click("Settings");
  await page.getByRole("combobox", { name: "Language" }).selectOption("fr");
  await click("Fermer");
  await click("Consulter le rapport");
  const fr = await download(page, "Télécharger Markdown");
  expect(fr).toContain("En retard");
  expect(fr).toContain("Dépassement du budget");
  await inspectPrint(page, "Rapport de clôture", "Annexe · historique");
});
