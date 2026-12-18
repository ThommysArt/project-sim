import { expect, test } from "@playwright/test";

// Run against a production build with ASPEN_TEST_URL set to the preview URL.
test("a missing analysis worker checks for an update without losing the run", async ({
  page,
  request,
}) => {
  const manifest = await request.get("/release.json");
  test.skip(
    !manifest.headers()["content-type"]?.includes("application/json"),
    "Only production builds publish a release ID",
  );
  const { release } = await manifest.json();
  expect(release).toBeTruthy();
  let published = release;
  let checks = 0;
  await page.route("**/release.json", (route) => {
    checks++;
    return route.fulfill({ json: { release: published } });
  });
  await page.route("**/estimate.worker-*.js", (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  const toast = page.locator(".release-toast");
  await button("Begin").click();
  await button("Board Aster Works").click();
  await button("Reports").click();
  await page.getByText("Exercise-model estimate").click();
  expect(checks).toBeGreaterThan(0);
  await expect(toast).toHaveCount(0);

  published = "next";
  await button("Run analysis").click();
  await expect(toast).toContainText("A new version is available");
  await toast.getByText("Dismiss").click();
  const previous = checks;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => checks).toBeGreaterThan(previous);
  await expect(toast).toHaveCount(0);

  published = "another";
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(toast).toBeVisible();
  published = release;
  await Promise.all([
    page.waitForEvent("load"),
    toast.getByRole("button", { name: "Reload" }).click(),
  ]);
  await expect(button("Reports")).toBeVisible();
  await expect(toast).toHaveCount(0);
});

test("a failed check stays silent and the next poll shows a localized update", async ({
  page,
  request,
}) => {
  const manifest = await request.get("/release.json");
  test.skip(
    !manifest.headers()["content-type"]?.includes("application/json"),
    "Only production builds publish a release ID",
  );
  await page.setViewportSize({ width: 360, height: 740 });
  await page.clock.install();
  await page.addInitScript(() => localStorage.setItem("aspen.language", "fr"));
  let checks = 0;
  await page.route("**/release.json", (route) =>
    ++checks === 1
      ? route.fulfill({ status: 503 })
      : route.fulfill({ json: { release: "next" } }),
  );
  await page.goto("/");
  await expect.poll(() => checks).toBe(1);
  const toast = page.locator(".release-toast");
  await expect(toast).toHaveCount(0);
  await page.clock.fastForward(300_000);
  await expect(toast).toContainText("Une nouvelle version est disponible");
  await expect(
    toast.getByRole("button", { name: "Recharger" }),
  ).toBeInViewport();
  await expect(toast).toBeInViewport({ ratio: 1 });
});
