import { test, expect } from "@playwright/test";
test("French sensor run keeps the same decisions, costs and final day", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).first();
  await button("Local AI and settings").click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("fr");
  await page.getByRole("combobox", { name: "Région" }).selectOption("CA");
  await expect(page.getByLabel("Devise des nouveaux projets")).toContainText(
    "CAD",
  );
  await button("Fermer").click();
  await button("Commencer").click();
  await button("Entrer dans Aster Works").click();
  await button("Calendrier").click();
  for (const choice of [
    /Accepter le retard/,
    /Confier l’unité/,
    /Payer les heures supplémentaires/,
  ]) {
    await button("Continuer").click();
    await button(choice).click();
    await button("English").click();
    await expect(button("Confirm decision")).toBeEnabled();
    await button("Français").click();
    await button("Confirmer la décision").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await button("Continuer").click();
  const end = page.locator(".ending");
  await expect(end).toContainText("D23");
  await expect(end).toContainText(/Dépassement du budget · 600\s*€/);
  await expect(end).toContainText(/10\s000\s*€/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(end).toBeInViewport({ ratio: 0.98 });
  await expect(end.locator("h2")).toHaveCSS("animation-name", "none");
  await expect(button("Passer l’animation")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(end.getByRole("button").first()).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await button("Consulter le bilan").click();
  await expect(
    page.getByRole("heading", { name: "Bilan du projet" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.locator(".ending")).toHaveCount(0);
});
test("absence pauses a sensor assignment and analysis is separate from project time", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("Begin").click();
  await button("Board Aster Works").click();
  await button("Resources").click();
  await page.getByText("Schedule availability", { exact: true }).click();
  await button("Save availability").click();
  await expect(page.locator(".learning")).toContainText("D20 → D22");
  await button("Reports").click();
  await page.getByText("Exercise-model estimate").click();
  await button("Run analysis").click();
  await expect(page.locator(".lesson-grid[aria-live]")).toContainText("/250", {
    timeout: 30000,
  });
  await button("Calendar").click();
  await button("Continue").click();
  await expect(page.getByRole("dialog")).toContainText("Paused · D4");
});
test("the selected station survives a reload without advancing time", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).first();
  await button("Begin").click();
  await button("Board Aster Works").click();
  await button(/^Design electronics/).click();
  await expect(page.getByRole("dialog")).toContainText("Design electronics");
  await page.reload();
  await expect(page.getByRole("dialog")).toContainText("Design electronics");
  await button("Close").click();
  await expect(page.locator(".ship-day")).toHaveText("Working day 0");
});

test("an unknown return survives reload, blocks analysis and resumes after review", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("Begin").click();
  await button("Board Aster Works").click();
  await button("Resources").click();
  await page.getByText("Schedule availability", { exact: true }).click();
  await page.getByLabel("Return unknown").check();
  await button("Save availability").click();
  await expect(page.locator(".learning")).toContainText("D20 → D21");
  await button("Reports").click();
  await page.getByText("Exercise-model estimate").click();
  await button("Run analysis").click();
  await expect(page.getByRole("alert")).toContainText(
    "Confirm the return date",
  );
  await button("Calendar").click();
  await button("Continue").click();
  const confirm = button("Confirm return next day");
  await expect(confirm).toBeVisible();
  await page.reload();
  await button("Resources").click();
  await expect(page.locator(".learning")).toContainText(
    "Next working day · D2",
  );
  await confirm.click();
  await expect(confirm).toHaveCount(0);
  await expect(page.locator(".learning")).toContainText("Return D2");
  await button("Reports").click();
  await page.getByText("Exercise-model estimate").click();
  await button("Run analysis").click();
  await expect(page.locator(".lesson-grid[aria-live]")).toContainText("/250", {
    timeout: 30000,
  });
  await button("Calendar").click();
  await button("Continue").click();
  await expect(page.getByRole("dialog")).toContainText("Paused · D3");
  expect(errors).toEqual([]);
});
