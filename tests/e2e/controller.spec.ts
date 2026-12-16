import { expect, test, type Page } from "@playwright/test";
import { seededValue } from "../../packages/core/src/engine";

type ControllerTestState = {
  axes: number[];
  buttons: number[];
  tap: number | null;
  vibration: GamepadEffectParameters[];
};

declare global {
  interface Window {
    testController: ControllerTestState;
  }
}

async function addController(page: Page) {
  await page.addInitScript(() => {
    const state = (window.testController = {
      axes: [0, 0, 0, 0],
      buttons: [],
      tap: null as number | null,
      vibration: [],
    });
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        const pressed = state.tap === null ? state.buttons : [state.tap];
        state.tap = null;
        return [
          {
            id: "DualSense Wireless Controller",
            index: 0,
            connected: true,
            mapping: "standard",
            axes: state.axes,
            buttons: Array.from({ length: 17 }, (_, index) => ({
              pressed: pressed.includes(index),
              value: Number(pressed.includes(index)),
            })),
            vibrationActuator: {
              effects: ["dual-rumble"],
              playEffect: (
                _effect: string,
                parameters: GamepadEffectParameters,
              ) => {
                state.vibration.push(parameters);
                return Promise.resolve("complete");
              },
            },
          },
        ];
      },
    });
  });
  const press = (...buttons: number[]) =>
    page.evaluate(async (buttons) => {
      window.testController.buttons = buttons;
      // Let the game sample both the press and the release.
      await new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      );
    }, buttons);
  const tap = (button: number) =>
    page.evaluate(async (button) => {
      // One sampled frame keeps a tap from becoming a repeat on a slow renderer.
      window.testController.tap = button;
      await new Promise<void>((done) => {
        const settle = () => {
          if (window.testController.tap === null)
            requestAnimationFrame(() => done());
          else requestAnimationFrame(settle);
        };
        requestAnimationFrame(settle);
      });
    }, button);
  const pulses = () =>
    page.evaluate(() =>
      window.testController.vibration.map((pulse) => pulse.duration),
    );
  return { press, tap, pulses };
}

test("controller bindings, station input and project feedback", async ({
  page,
}) => {
  const { press, pulses } = await addController(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Local AI and settings" }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(
    settings.getByText("DualSense Wireless Controller connected"),
  ).toBeVisible();
  await settings.getByRole("button", { name: "Test vibration" }).click();
  await expect(settings.getByText("Vibration test complete.")).toBeVisible();
  await settings.getByRole("button", { name: /Use station/ }).click();
  await press(2);
  await expect(
    settings.getByRole("button", { name: /Use station/ }),
  ).toContainText("□");
  await press();
  await page.reload();

  await page
    .locator(".case-card")
    .filter({ hasText: "Sensor prototype delivery" })
    .getByRole("button", { name: "Begin", exact: true })
    .click();
  let seed = 0;
  while (seededValue(seed, "supplier-delay") >= 0.2) seed++;
  await page.getByLabel("Replay seed").fill(String(seed));
  await page.getByRole("button", { name: "Board Aster Works" }).click();
  await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible({
    timeout: 30000,
  });
  await press(2);
  const task = page.getByRole("dialog", { name: "Project station" });
  await expect(task).toBeVisible();
  await expect(
    task.getByRole("heading", {
      name: "Agree requirements and acceptance checks",
    }),
  ).toBeVisible();
  await expect.poll(pulses).toEqual([85]);
  await task.getByRole("button", { name: "Close", exact: true }).click();
  await expect(task).not.toBeVisible();
  // Walking north leaves the control center through its open door into the
  // executive suite; heading back south returns to the department floor.
  await press(12);
  await expect(page.locator(".ship-room")).toContainText(
    "Executive Management",
    {
      timeout: 15000,
    },
  );
  await press(13);
  await expect(page.locator(".ship-room")).toContainText(
    "Project Control Center",
    { timeout: 15000 },
  );
  await press();

  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  const proceed = page.getByRole("button", { name: "Continue", exact: true });
  await proceed.click();
  await expect.poll(pulses).toEqual([85, 210]);
  await page
    .getByRole("button", { name: /Use a substitute component/ })
    .click();
  await page.getByRole("button", { name: /Request approval/ }).click();
  await page.getByRole("button", { name: /Record approval/ }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await expect(
    page.getByRole("dialog", { name: "Project event" }),
  ).not.toBeVisible();
  await expect.poll(pulses).toEqual([85, 210]);
  await proceed.click();
  await expect.poll(pulses).toEqual([85, 210, 460]);
});

test("DualSense navigates the project and updates hints without a mouse", async ({
  page,
}) => {
  const { press, tap, pulses } = await addController(page);
  const app = page.locator(".app");
  const tabs = page.getByRole("navigation", { name: "Project views" });
  const activeTab = (name: string) =>
    expect(tabs.getByRole("button", { name, exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
  const dialog = (name: string) => page.getByRole("dialog", { name });

  await page.goto("/");
  const firstBegin = page
    .getByRole("button", { name: "Begin", exact: true })
    .first();
  await expect(firstBegin).toBeVisible();
  await expect(app).toHaveAttribute("data-input-mode", "keyboard");
  await tap(8);
  await expect(app).toHaveAttribute("data-input-mode", "controller");
  await expect(firstBegin).toBeFocused();
  await tap(0);
  await expect(dialog("Prepare your run")).toBeVisible();
  await tap(1);
  await expect(dialog("Prepare your run")).not.toBeVisible();
  await expect(firstBegin).toBeFocused();
  await tap(0);
  await expect(
    page.getByRole("button", { name: "Board Aster Works" }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Board Aster Works" }),
  ).toBeFocused();
  await tap(0);
  await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible({
    timeout: 30000,
  });
  await activeTab("Aster Works");
  await expect(page.locator(".ship-instruction")).toContainText("×");
  await expect(
    tabs.getByRole("button", { name: "Next project view" }),
  ).toHaveText("R1");

  await tap(9);
  await expect(
    dialog("Project menu").getByRole("button", { name: "Resume" }),
  ).toBeFocused();
  await tap(13);
  await expect(
    dialog("Project menu").getByRole("button", { name: "Station map" }),
  ).toBeFocused();
  await tap(0);
  await expect(dialog("Station map")).toBeVisible();
  await tap(1);
  await expect(dialog("Station map")).not.toBeVisible();
  await tap(3);
  await expect(dialog("Station map")).toBeVisible();
  await tap(1);
  await tap(0);
  await expect(dialog("Project station")).toBeVisible();
  await tap(1);
  await expect(dialog("Project station")).not.toBeVisible();

  await press(5);
  await activeTab("Calendar");
  await expect(
    page.getByRole("button", { name: "Continue", exact: true }),
  ).toBeFocused();
  await page.waitForTimeout(430);
  await activeTab("Calendar");
  await press();
  await tap(5);
  await activeTab("Activities");
  await tap(4);
  await activeTab("Calendar");

  const stop = page.getByLabel("Continue until");
  await tap(14);
  await expect(stop).toBeFocused();
  await tap(0);
  await expect(stop).toHaveAttribute("data-controller-adjusting", "");
  await tap(15);
  await expect(stop).toHaveValue("day");
  await tap(14);
  await expect(stop).toHaveValue("event");
  await tap(1);
  await expect(stop).not.toHaveAttribute("data-controller-adjusting");
  await activeTab("Calendar");

  await tap(15);
  await expect(
    page.getByRole("button", { name: "Continue", exact: true }),
  ).toBeFocused();
  await tap(0);
  await expect(dialog("Project event")).toBeVisible();
  await tap(1);
  await expect(dialog("Project event")).not.toBeVisible();
  const pending = page.getByRole("button", { name: /Decision required/ });
  await expect(pending).toBeFocused();
  await tap(0);
  const event = dialog("Project event");
  await expect(
    event.getByRole("button", { name: /Accept the delay/ }),
  ).toBeFocused();
  await tap(0);
  await expect(
    event.getByRole("button", { name: /Accept the delay/ }),
  ).toHaveClass("selected");

  await tap(1);
  await tap(1);
  await activeTab("Aster Works");
  await page.keyboard.press("a");
  await expect(app).toHaveAttribute("data-input-mode", "keyboard");
  await expect(page.locator(".ship-instruction")).toContainText("W A S D");
  await page.evaluate(() => (window.testController.axes[0] = 0.1));
  await expect(app).toHaveAttribute("data-input-mode", "keyboard");
  await tap(3);
  await expect(app).toHaveAttribute("data-input-mode", "controller");
  await expect(dialog("Station map").getByText("○")).toBeVisible();
  await expect
    .poll(pulses)
    .toEqual(expect.arrayContaining([24, 38, 52, 62, 85, 210]));
});
