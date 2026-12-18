import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { inspectPrint } from "./printReport";
function controls(page: Page) {
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).first();
  async function download(name: string) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      button(name).click(),
    ]);
    return readFile(await file.path(), "utf8");
  }
  return { button, download };
}
test("substitution failure and approval remain French in Reports and downloads", async ({
  page,
}) => {
  const { button, download } = controls(page);
  await page.goto("/");
  await button("Begin").click();
  await page.getByLabel("Replay seed").fill("5");
  await button("Board Aster Works").click();
  await button("Calendar").click();
  await button("Continue").click();
  await button(/Use a substitute component/).click();
  await button("Request approval from Nia").click();
  await button(/Record approval/).click();
  await button("Français").click();
  await button("Confirmer la décision").click();
  await button("Calendrier").click();
  for (const choice of [
    /Confier l’unité/,
    /Payer les heures supplémentaires/,
  ]) {
    await button("Continuer").click();
    await button(choice).click();
    await button("Confirmer la décision").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await button("Continuer").click();
  await button("Consulter le bilan").click();
  const failure =
    "Le composant de remplacement a échoué aux essais de compatibilité. Il faut deux jours de reprise et 400 € avant la livraison.";
  const approval =
    "Dérogation approuvée par Nia · Représentante du client (simulation) : Le remplacement de la pièce spécifiée est approuvé. Les contrôles de compatibilité et toutes les exigences de performance restent obligatoires.";
  await expect(
    page.getByText("1 jour ouvré d’avance", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.locator(".supplier-result")).toContainText(failure);
  await expect(
    page.getByText(
      "Si le risque se réalise, ses effets s’appliquent avant le début de l’activité « Effectuer les contrôles fonctionnels et d’étalonnage ».",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText(
    /Two rework|ouvré early|\bDecision\b/,
  );
  const exported = JSON.parse(
    await download("Exporter les données de simulation (JSON)"),
  );
  const csv = await download("Historique CSV");
  await button("Consulter le rapport").click();
  const report = await download("Télécharger Markdown");
  expect(report).toContain("Critères révisés respectés par dérogation");
  expect(report).toContain(failure);
  expect(report).toContain("D23");
  await inspectPrint(page, "Rapport de clôture", "Annexe · historique");
  await page.keyboard.press("Escape");
  for (const sentence of [failure, approval]) {
    await expect(page.locator(".history-log")).toContainText(sentence);
    expect(exported.history).toContain(sentence);
    expect(csv).toContain(sentence);
  }
  expect(await download("Générer la charte du projet")).toContain(
    "## Objectifs et périmètre",
  );
});
for (const [index, response, sentence] of [
  [
    1,
    "Attendre et conserver la vérification complète",
    "Début de l’activité « Auditer les données et définir les critères de réception ».",
  ],
  [
    2,
    "Réviser le plan",
    "Début de l’activité « Relever les dimensions de la salle ».",
  ],
] as const) {
  test("French history and exports for " + response, async ({ page }) => {
    const { button, download } = controls(page);
    await page.goto("/");
    await page
      .getByRole("button", { name: "Begin", exact: true })
      .nth(index)
      .click();
    await button("Board Aster Works").click();
    await button("Calendar").click();
    await button("Continue").click();
    await button("Français").click();
    await button(new RegExp(response)).click();
    await button("Confirmer la décision").click();
    await button("Rapports").click();
    await expect(page.locator(".history-log")).toContainText(sentence);
    const exported = JSON.parse(
      await download("Exporter les données de simulation (JSON)"),
    );
    await button("Consulter le rapport").click();
    await inspectPrint(page, "Rapport d’avancement", "Annexe · historique");
    await page.keyboard.press("Escape");
    expect(exported.history).toEqual(
      expect.arrayContaining([sentence, response]),
    );
    expect(await download("Historique CSV")).toContain(sentence);
    const charter = await download("Générer la charte du projet");
    expect(charter).toContain("BROUILLON");
    expect(charter).toContain("Critères de réception");
    expect(charter).not.toContain(response);
  });
}
test("Canadian defaults preserve imported currency and office previews staffing through return", async ({
  page,
}) => {
  const { button, download } = controls(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await button("Local AI and settings").click();
  await page.getByRole("combobox", { name: "Region" }).selectOption("CA");
  await button("Close").click();
  await button("Import your project").click();
  await button("Create a case manually").click();
  const currency = page.getByRole("combobox", {
    name: "Currency",
    exact: true,
  });
  await expect(currency).toHaveValue("CAD");
  await button("Change source").click();
  const project = {
    id: "seats",
    title: "Staffing exercise",
    currency: "GBP",
    deadlineDays: 20,
    budgetCents: 98765,
    resources: [{ id: "R", name: "R", capacity: 2 }],
    tasks: [
      {
        id: "A",
        name: "Build",
        duration: 10,
        costCents: 12345,
        resources: ["R"],
        room: "Open Space",
      },
    ],
    origin: "imported",
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "case.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await expect(page.getByLabel("Full case definition")).toHaveValue(
    /"currency": "GBP"/,
  );
  await page.getByRole("checkbox").check();
  await button("Save reviewed case").click();
  const card = page.locator(".case-card").filter({ hasText: project.title });
  await expect(card).toBeVisible();
  await page.reload();
  await card.getByText("Review case").click();
  expect(JSON.parse(await download("Export case"))).toMatchObject({
    currency: "GBP",
    budgetCents: 98765,
    tasks: [{ costCents: 12345 }],
  });
  await button("Close").click();
  await card.getByText("Begin").click();
  await button("Board Aster Works").click();
  await button("Resources").click();
  await page.getByText("Schedule availability", { exact: true }).click();
  await expect(page.getByLabel("Continue active work")).toBeDisabled();
  for (const [index, reason] of [
    "absence",
    "absence",
    "remote",
    "break",
    "absence",
  ].entries()) {
    await page.getByRole("combobox", { name: "Reason" }).selectOption(reason);
    await page.locator('[name="seats"]').fill(index === 1 ? "1" : "2");
    await page.locator('[name="start"]').fill(String(index + 1));
    await page.locator('[name="return"]').fill(String(index + 2));
    if (index === 4) await page.getByLabel("Qualified cover approved").check();
    await button("Save availability").click();
    await expect(page.locator(".learning")).toContainText(
      "Return D" + (index + 2),
    );
  }
  await button("Aster Works").click();
  const marker = page.locator('.npc-hit[data-name="Kai"]');
  for (const [index, badge] of [
    "⊘ Unavailable",
    "◐ 1/2",
    "⌂ Remote",
    "☕ Break",
    "✓ Cover",
    "",
  ].entries()) {
    if (index) {
      await button("Calendar").click();
      await page.getByLabel("Continue until").selectOption("day");
      await button("Continue").click();
      await button("Aster Works").click();
      await expect(page.locator(".ship-day")).toHaveText(
        "Working day " + index,
      );
    }
    await expect(marker).toHaveAttribute(
      "data-capacity",
      (index === 0 ? 0 : index === 1 ? 1 : 2) + "/2",
    );
    await expect(marker).toHaveAttribute(
      "data-occupancy",
      [0, 2, 3].includes(index) ? "empty" : "present",
    );
    if (badge) {
      await expect(page.locator(".availability-day")).toHaveText(
        "Availability for next working day D" + (index + 1),
      );
      await expect(marker).toHaveAttribute("data-work", badge);
    } else await expect(marker).not.toHaveAttribute("data-work", /.+/);
  }
});
