import { describe, expect, it } from "vitest";
import {
  captureControllerBinding,
  controllerInput,
  defaultControllerSettings,
  selectController,
  snapshotController,
} from "./controller";

function controller({
  axes = [0, 0],
  pressed = [],
  mapping = "",
  index = 0,
}: {
  axes?: number[];
  pressed?: number[];
  mapping?: GamepadMappingType;
  index?: number;
} = {}): Gamepad {
  return {
    id: `Controller ${index}`,
    index,
    mapping,
    connected: true,
    timestamp: 0,
    axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({
      pressed: pressed.includes(i),
      value: Number(pressed.includes(i)),
      touched: false,
    })),
    hapticActuators: [],
    vibrationActuator: undefined as unknown as GamepadHapticActuator,
  };
}

describe("controller input", () => {
  it("filters stick drift and normalizes diagonal D-pad movement", () => {
    const pad = controller({ mapping: "standard", axes: [0.1, 0.1] });
    expect(controllerInput(pad, defaultControllerSettings)).toEqual({
      x: 0,
      y: 0,
      interact: false,
    });
    const diagonal = controller({ mapping: "standard", pressed: [0, 12, 15] });
    const input = controllerInput(diagonal, defaultControllerSettings);
    expect(Math.hypot(input.x, input.y)).toBeCloseTo(1);
    expect(input.x).toBeCloseTo(-input.y);
    expect(input.interact).toBe(true);
  });

  it("maps an axis with an off-center resting value on an unmapped device", () => {
    const neutral = controller({ axes: [0, 0, -1] });
    const active = controller({ axes: [0, 0, 1] });
    const right = captureControllerBinding(active, snapshotController(neutral));
    expect(right).toEqual({ type: "axis", index: 2, sign: 1, rest: -1 });
    const settings = {
      ...defaultControllerSettings,
      bindings: { [active.id]: { right } },
    };
    expect(controllerInput(neutral, settings).x).toBe(0);
    expect(controllerInput(active, settings).x).toBe(1);
  });

  it("prefers standard controllers in Automatic and respects an explicit device", () => {
    const generic = controller();
    const standard = controller({ index: 1, mapping: "standard" });
    expect(selectController([generic, standard], null)).toBe(standard);
    expect(selectController([generic, standard], generic)).toBe(generic);
    expect(selectController([standard], generic)).toBeUndefined();
  });
});
