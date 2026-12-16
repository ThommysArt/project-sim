import { test, expect } from "@playwright/test";

const record = !!process.env.RECORD_SUPPLIER;
test.use({
  video: record ? { mode: "on", size: { width: 1440, height: 1000 } } : "off",
});

for (const substitute of [false, true]) {
  test(
    substitute ? "supplier substitution" : "supplier wait",
    async ({ page }) => {
      const button = (name: string | RegExp) =>
        page.getByRole("button", { name, exact: true });
      const pause = async () => {
        if (record) await page.waitForTimeout(2300);
      };
      const click = async (name: string | RegExp) => {
        await button(name).click({ timeout: 10000 });
        await pause();
      };
      const dialog = page.getByRole("dialog");
      await page.goto("/");
      await button("Begin").first().click();
      await page.getByLabel("Replay seed").fill("5");
      await click("Board Aster Works");
      await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible({
        timeout: 45000,
      });
      await click("Calendar");
      await click("Continue");
      await expect(dialog).toContainText("Forecast D20");
      if (!substitute) {
        await click("Meet in office");
        await click("Consult buyer");
        await expect(dialog).toContainText("supplier now offers");
        await click("Consult engineering");
        await click("Compare responses");
      } else await click("Buyer");
      await click(
        substitute ? /Use a substitute component/ : /Accept the delay/,
      );
      if (substitute) {
        await click("Engineering");

        await expect(dialog).toContainText("20%");
        await expect(button("Confirm decision")).toBeDisabled();
        await expect(dialog).toContainText("Nia always approves this request");
        await click("Request approval from Nia");
        await expect(dialog.locator(".episode-voice").last()).toContainText(
          "Nia · Customer",
        );
        await click(/Record approval · Nia/);
        await expect(dialog).toContainText("Approval received · Nia");
      }
      await expect(dialog).toContainText(/Paused . D2/);
      await click("Confirm decision");
      await click("Calendar");
      const stop = page.getByLabel("Continue until");
      await stop.selectOption("week");
      await click("Continue");
      await click(/Supplier briefing.*D7/);
      await expect(dialog).toContainText(
        substitute ? "Finish D21" : "Finish D23",
      );
      await expect(dialog).toContainText("Working");
      await expect(dialog).toContainText("Blocked");
      if (!substitute) await expect(dialog).toContainText("Waiting");
      await click("Office");

      await expect(page.locator(".ship-day")).toHaveText("Working day 7");
      if (!substitute) {
        await click(/Outstanding order/);
        await expect(dialog).toContainText("Waiting");
        await click("Close");
      }
      await click("Calendar");
      if (substitute) {
        await stop.selectOption("week");
        await click("Continue");
        await stop.selectOption("day");
        for (let step = 0; step < 2; step++) {
          await button("Continue").click();
          await expect(
            button(new RegExp("Latest changes.*D" + (13 + step))),
          ).toBeAttached();
          await expect(page.locator(".day-sky")).toHaveCount(0, {
            timeout: 10000,
          });
        }
        await click(/Latest changes.*D14/);
        await click(/Risk realized Correct substitute fit/);
        await expect(dialog).toContainText("2 working days later");
        await expect(dialog).toContainText("Compatibility failed");
        await pause();
        await click("Close");
      }
      await stop.selectOption("event");
      await click("Continue");
      await click("Review supplier execution");
      await expect(dialog).toContainText("Finish D23");
      await expect(dialog).toContainText(substitute ? /9\s050/ : /8\s400/);
      await expect(
        dialog.locator(".episode-row").getByText("Correct substitute fit"),
      ).toHaveCount(substitute ? 1 : 0);
      await pause();
      await click("Close");
      await expect(page.locator(".calendar-mini-stats")).toContainText(
        "23 working days",
      );
      await click("Budget");
      const cost = substitute ? /9\s050/ : /8\s400/;
      await expect(page.locator(".report-metrics").first()).toContainText(cost);
      await click("Reports");
      await expect(page.locator(".supplier-result")).toContainText(cost);
      await expect(page.locator(".supplier-result")).toContainText(
        "Finish D23",
      );
      await expect(
        page.getByRole("cell", { name: "1 working day early" }),
      ).toBeVisible();
      if (substitute)
        await expect(
          page.getByText(/Acceptance concession approved by Nia/).first(),
        ).toBeVisible();
    },
  );
}

test("reports a one-day deadline overrun after in-house rework", async ({
  page,
}) => {
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Begin").first().click();
  for (const name of [
    "Board Aster Works",
    "Calendar",
    "Continue",
    /Accept the delay/,
    "Confirm decision",
    "Continue",
    /Extend the checks in-house/,
    "Confirm decision",
    "Reports",
  ]) {
    await button(name).click();
  }
  await expect(
    page.getByRole("cell", { name: "1 working day overdue" }),
  ).toBeVisible();
});
