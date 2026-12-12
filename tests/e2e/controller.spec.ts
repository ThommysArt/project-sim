import { expect, test } from "@playwright/test";
import { seededValue } from "../../packages/core/src/engine";

type ControllerTestState = {
  axes: number[];
  buttons: number[];
  vibration: GamepadEffectParameters[];
};

declare global {
  interface Window {
    testController: ControllerTestState;
  }
}

test("controller bindings, station input and project feedback", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const state = (window.testController = {
      axes: [0, 0, 0, 0],
      buttons: [],
      vibration: [],
    });
    Object.defineProperty(navigator, "getGamepads", {
      value: () => [
        {
          id: "DualSense Wireless Controller",
          index: 0,
          connected: true,
          mapping: "standard",
          axes: state.axes,
          buttons: Array.from({ length: 17 }, (_, index) => ({
            pressed: state.buttons.includes(index),
            value: Number(state.buttons.includes(index)),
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
      ],
    });
  });
  const press = async (...buttons: number[]) =>
    page.evaluate(
      (buttons) => (window.testController.buttons = buttons),
      buttons,
    );
  const pulses = () =>
    page.evaluate(() =>
      window.testController.vibration.map((pulse) => pulse.duration),
    );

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
  ).toHaveText("Use stationButton 3");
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
  await expect(page.locator(".ship-screen[data-ready=true]")).toBeVisible();
  await press(2);
  const task = page.getByRole("dialog", { name: "Project station" });
  await expect(task).toBeVisible();
  await expect(
    task.getByRole("heading", { name: "Complete customer acceptance" }),
  ).toBeVisible();
  await expect.poll(pulses).toEqual([85]);
  await task.getByRole("button", { name: "Close", exact: true }).click();
  await expect(task).not.toBeVisible();
  await press(13);
  await expect(page.locator(".ship-room")).toHaveText("Clinic");
  await press();

  await page.getByRole("button", { name: "CALENDAR", exact: true }).click();
  const proceed = page.getByRole("button", { name: "Continue", exact: true });
  await proceed.click();
  await expect.poll(pulses).toEqual([85, 210]);
  await page
    .getByRole("button", { name: /Use a substitute component/ })
    .click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await expect(
    page.getByRole("dialog", { name: "Project event" }),
  ).not.toBeVisible();
  await expect.poll(pulses).toEqual([85, 210]);
  await proceed.click();
  await expect.poll(pulses).toEqual([85, 210, 460]);
});
