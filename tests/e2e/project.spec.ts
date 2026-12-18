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
    "Depends on Receive and check components, Implement firmware",
  );
  await expect(page.locator(".task-list button").first()).toContainText(
    "No dependencies",
  );
  await page.screenshot({ path: "/tmp/aspen-ship.png" });
  await page.getByRole("button", { name: "Station map" }).click();
  await expect(page.locator(".here")).toHaveText("Project Control Center");
  await expect(page.locator(".map-plan button")).toHaveCount(5);
  await page.getByRole("button", { name: "Close map" }).click();
  // The sensor project has no executive suite north of project control.
  await page.keyboard.down("w");
  await expect(page.locator(".ship-room")).toContainText("Common area", {
    timeout: 15000,
  });
  await page.keyboard.up("w");
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await expect(page.locator(".career-calendar")).toBeVisible();
  await page.screenshot({ path: "/tmp/aspen-calendar.png" });
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Project event" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Components delayed", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Accept the delay/ }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await expect(
    page.getByRole("dialog", { name: "Project event" }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Pre-check flags calibration drift",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /Send the unit to an accredited lab/ })
    .click();
  await expect(page.locator(".decision-budget")).toContainText(
    /Budget headroom · 100\s*€/,
  );
  const effects = page.getByLabel("Decision effects");
  await expect(effects).toContainText(
    "Run functional and calibration checks: +1 working day",
  );
  await expect(effects).toContainText(/Direct payment: 900\s*€/);
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Client requests an earlier handover",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Pay the team overtime/ }).click();
  await expect(page.locator(".decision-budget")).toContainText(
    /Forecast over budget · 600\s*€/,
  );
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Completed", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".ending")).toContainText(/Over budget · 600\s*€/);
  await expect(page.locator(".calendar-mini-stats")).toContainText(
    "ACTUAL 23 working days",
  );
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Project debrief", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".report-metrics")).toContainText("23");
  await expect(page.locator(".report-metrics")).toContainText("€10,000");
  await expect(page.locator(".report-metrics")).toContainText(
    "Headroom · 1 working day",
  );
  await page.screenshot({ path: "/tmp/aspen-report.png", fullPage: true });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Project debrief", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Aster Works", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Minor office problems").selectOption("4");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: /Start shift|Next shift|Shift stats|upgrades|Assign staff/i,
    }),
  ).toHaveCount(0);
  await expect(assembly).toContainText(
    "Receive and check components (complete), Implement firmware (complete)",
  );
  await expect(page.locator(".ship-canvas canvas")).toBeVisible({
    timeout: 30000,
  });
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-metrics")).toContainText("23");
  await page.getByRole("button", { name: "Replay case", exact: true }).click();
  await expect(page.locator(".career-calendar")).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: /Expedite the shipment/ }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: /Send the unit to an accredited lab/ })
    .click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: /Pay the team overtime/ }).click();
  await expect(page.locator(".decision-budget")).toContainText(
    /Forecast over budget · 1\s200\s*€/,
  );
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-metrics")).toContainText("20");
  await expect(page.locator(".report-metrics")).toContainText("€10,600");
  expect(errors).toEqual([]);
});

test("local CSV stays in this browser and runs without a backend", async ({
  page,
  browser,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  const externalRequests: string[] = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.protocol.startsWith("http") && url.origin !== origin) {
      externalRequests.push(url.origin);
      return route.abort();
    }
    return route.continue();
  });
  const externalSockets: string[] = [];
  page.on("websocket", (socket) => {
    if (new URL(socket.url()).host !== new URL(origin).host)
      externalSockets.push(socket.url());
  });
  await page.goto("/");
  await expect(
    page.getByText("Local workspace · saved in this browser"),
  ).toBeVisible();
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
  await page.getByRole("button", { name: "Save reviewed case" }).click();
  const card = page
    .locator(".case-card")
    .filter({ hasText: "import-verification" });
  await expect(card).toBeVisible();
  await page.reload();
  await expect(card).toBeVisible();
  const other = await browser.newContext({ baseURL });
  try {
    const otherPage = await other.newPage();
    await otherPage.goto("/");
    await expect(
      otherPage.getByRole("heading", { name: "Choose a project" }),
    ).toBeVisible();
    await expect(otherPage.locator(".case-card")).toHaveCount(3);
  } finally {
    await other.close();
  }
  await card.getByRole("button", { name: "Begin", exact: true }).click();
  await page.getByRole("button", { name: "Board Aster Works" }).click();
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  // The import suggests one decision; resolve it without extra cost.
  await expect(
    page.getByRole("dialog", { name: "Project event" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Try a workaround/ }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await expect(
    page.getByRole("dialog", { name: "Project event" }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(page.locator(".report-metrics")).toContainText("300");
  expect(externalRequests).toEqual([]);
  expect(externalSockets).toEqual([]);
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
  test.setTimeout(210000);
  await page.goto("/");
  await page.getByRole("button", { name: "Import your project" }).click();
  await page.getByLabel(/Use local extraction/).check();
  await page
    .locator("input[type=file]")
    .setInputFiles("tests/fixtures/printed-project.png");
  await expect(page.getByLabel("Activity 1 name")).toHaveValue(
    "Design electronics",
    { timeout: 180000 },
  );
  await expect(page.getByLabel("Activity 2 name")).toHaveValue(
    "Build prototype",
  );
  await expect(page.getByLabel("Activity 1 duration")).toHaveValue("3");
  await expect(page.getByLabel("Activity 1 cost")).toHaveValue("900");
  await expect(page.getByLabel("Activity 2 cost")).toHaveValue("600");
  await expect(page.getByLabel("Activity 2 duration")).toHaveValue("2");
  await expect(page.getByLabel("Activity 1 resources")).toHaveValue("Engineer");
  await expect(page.getByLabel("Activity 2 resources")).toHaveValue(
    "Technician",
  );
  await expect(page.getByLabel("Activity 1 ID")).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Save reviewed case" }),
  ).toBeEnabled();
});

test("native PDF review works without specialist downloads", async ({
  page,
}) => {
  await page.setContent("<p>Confirm project requirements</p>");
  const buffer = await page.pdf();
  await page.goto("/");
  await page.getByRole("button", { name: "Import your project" }).click();
  await expect(page.getByLabel(/Use local extraction/)).not.toBeChecked();
  await page.locator("input[type=file]").setInputFiles({
    name: "project.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await expect(page.locator(".source-review")).toContainText(
    "Confirm project requirements",
  );
});

test("ProjectLibre reads only embedded XML and keeps predecessor IDs", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Import your project" }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "example.pod",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(`prefix@@@@@@@@@@ProjectLibreSeparator_MSXML@@@@@@@@@@
    <Project xmlns="http://schemas.microsoft.com/project"><Tasks>
    <Task><UID>4</UID><Name>Design</Name><Duration>PT8H</Duration></Task>
    <Task><UID>5</UID><Name>Build</Name><Duration>PT16H</Duration>
    <PredecessorLink><PredecessorUID>4</PredecessorUID><Type>1</Type></PredecessorLink></Task>
    </Tasks></Project>`),
  });
  await expect(page.getByLabel("Activity 2 predecessors")).toHaveValue("4");
  await expect(page.getByLabel("Activity 2 duration")).toHaveValue("2");
});

test("batch and subsequent uploads preserve the schedule, charter and edits", async ({
  page,
}) => {
  await page.setContent("<p>Project Sponsor: Alex Lee</p>");
  const charter = {
    name: "charter.pdf",
    mimeType: "application/pdf",
    buffer: await page.pdf(),
  };
  const schedule = {
    name: "plan.pod",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(`@@@@@@@@@@ProjectLibreSeparator_MSXML@@@@@@@@@@
    <Project xmlns="http://schemas.microsoft.com/project">
      <Tasks><Task><UID>1</UID><Name>Design</Name><Duration>PT96H</Duration></Task></Tasks>
      <Resources><Resource><UID>2</UID><Name>Engineer</Name><StandardRate>29</StandardRate></Resource></Resources>
      <Assignments><Assignment><TaskUID>1</TaskUID><ResourceUID>2</ResourceUID><Units>0.125</Units><Work>PT12H</Work></Assignment></Assignments>
    </Project>`),
  };
  await page.goto("/");
  await page.getByRole("button", { name: "Import your project" }).click();
  await page.locator("input[type=file]").setInputFiles([charter, schedule]);
  await expect(page.getByLabel("Project name")).toHaveValue("plan");
  await expect(page.getByLabel("Activity 1 cost")).toHaveValue("348");
  await page.getByLabel("Activity 1 name").fill("Revised design");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add files" }).click();
  await (
    await chooser
  ).setFiles([
    schedule,
    {
      name: "more.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id,name,duration,cost\n2,Build,3,200\n"),
    },
  ]);
  await expect(page.locator(".source-review")).toHaveCount(3);
  await expect(page.getByLabel("Activity 1 name")).toHaveValue(
    "Revised design",
  );
  await expect(page.getByLabel("Activity 2 name")).toHaveValue("Build");
  await expect(page.locator("#case-save input")).toHaveCount(0);
  await page.getByText("Project charter · optional").click();
  await expect(
    page.getByRole("textbox", { name: "Sponsor", exact: true }),
  ).toHaveValue("Alex Lee");
});
