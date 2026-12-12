import { z } from "zod";

const bindingSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("button"), index: z.int().nonnegative() }),
  z.object({
    type: z.literal("axis"),
    index: z.int().nonnegative(),
    sign: z.union([z.literal(-1), z.literal(1)]),
    rest: z.number().min(-1).max(1),
  }),
]);

const bindingsSchema = z.object({
  up: bindingSchema.optional(),
  down: bindingSchema.optional(),
  left: bindingSchema.optional(),
  right: bindingSchema.optional(),
  interact: bindingSchema.optional(),
});

const settingsSchema = z.object({
  enabled: z.boolean(),
  device: z.object({ id: z.string(), index: z.int().nonnegative() }).nullable(),
  deadZone: z.int().min(0).max(50),
  vibration: z.int().min(0).max(100),
  bindings: z.record(z.string(), bindingsSchema),
});

export type ControllerBinding = z.infer<typeof bindingSchema>;
export type ControllerSettings = z.infer<typeof settingsSchema>;
export type ControllerAction = keyof z.infer<typeof bindingsSchema>;

const settingsKey = "aspen.controller";
export const defaultControllerSettings: ControllerSettings = {
  enabled: true,
  device: null,
  deadZone: 18,
  vibration: 70,
  bindings: {},
};

export function loadControllerSettings(): ControllerSettings {
  try {
    const stored = JSON.parse(localStorage.getItem(settingsKey) ?? "null");
    const parsed = settingsSchema.safeParse(stored);
    if (parsed.success) return parsed.data;
  } catch {
    // Storage can be unavailable or contain invalid JSON.
  }
  return defaultControllerSettings;
}

export function saveControllerSettings(settings: ControllerSettings) {
  try {
    localStorage.setItem(settingsKey, JSON.stringify(settings));
  } catch {
    // The settings still apply for the current session.
  }
}

export function connectedControllers(): Gamepad[] {
  try {
    return Array.from(navigator.getGamepads?.() ?? []).filter(
      (pad): pad is Gamepad => Boolean(pad?.connected),
    );
  } catch {
    return [];
  }
}

export function selectController(
  pads: readonly Gamepad[],
  device: ControllerSettings["device"],
) {
  if (!device) return pads.find((pad) => pad.mapping === "standard") ?? pads[0];
  return (
    pads.find((pad) => pad.id === device.id && pad.index === device.index) ??
    pads.find((pad) => pad.id === device.id)
  );
}

const directions = {
  up: { axis: 1, sign: -1, button: 12 },
  down: { axis: 1, sign: 1, button: 13 },
  left: { axis: 0, sign: -1, button: 14 },
  right: { axis: 0, sign: 1, button: 15 },
} as const;

function buttonDown(pad: Gamepad, index: number) {
  const button = pad.buttons[index];
  return Boolean(button && (button.pressed || button.value >= 0.5));
}

function bindingValue(pad: Gamepad, binding: ControllerBinding) {
  if (binding.type === "button") return Number(buttonDown(pad, binding.index));
  const value = pad.axes[binding.index] ?? binding.rest;
  const range = 1 - binding.rest * binding.sign;
  return range > 0
    ? Math.max(0, ((value - binding.rest) * binding.sign) / range)
    : 0;
}

export function controllerInput(pad: Gamepad, settings: ControllerSettings) {
  const bindings = settings.bindings[pad.id];
  const direction = (action: keyof typeof directions) => {
    const binding = bindings?.[action];
    if (binding) return bindingValue(pad, binding);
    const { axis, sign, button } = directions[action];
    if (pad.mapping === "standard" && buttonDown(pad, button)) return 1;
    return Math.max(0, (pad.axes[axis] ?? 0) * sign);
  };
  const x = direction("right") - direction("left");
  const y = direction("down") - direction("up");
  const length = Math.hypot(x, y);
  const deadZone = settings.deadZone / 100;
  const strength = Math.max(
    0,
    (Math.min(length, 1) - deadZone) / (1 - deadZone),
  );
  const binding = bindings?.interact;
  return {
    x: length ? (x / length) * strength : 0,
    y: length ? (y / length) * strength : 0,
    interact: binding ? bindingValue(pad, binding) >= 0.5 : buttonDown(pad, 0),
  };
}

export function snapshotController(pad: Gamepad) {
  return {
    axes: Array.from(pad.axes),
    buttons: Array.from(pad.buttons, (_, index) => buttonDown(pad, index)),
  };
}

export function captureControllerBinding(
  pad: Gamepad,
  resting: ReturnType<typeof snapshotController>,
) {
  const button = pad.buttons.findIndex(
    (_, index) => buttonDown(pad, index) && !resting.buttons[index],
  );
  if (button >= 0) return { type: "button", index: button } as const;

  let binding: ControllerBinding | undefined;
  let threshold = 0.55;
  for (const [index, value] of pad.axes.entries()) {
    const rest = resting.axes[index] ?? 0;
    const change = value - rest;
    if (Math.abs(change) < threshold) continue;
    threshold = Math.abs(change);
    binding = { type: "axis", index, sign: change < 0 ? -1 : 1, rest };
  }
  return binding;
}

const effects = {
  station: { duration: 85, strongMagnitude: 0.14, weakMagnitude: 0.45 },
  event: { duration: 210, strongMagnitude: 0.45, weakMagnitude: 0.65 },
  risk: { duration: 460, strongMagnitude: 1, weakMagnitude: 0.75 },
};

export function supportsRumble(pad: Gamepad | undefined) {
  return Boolean(rumbleActuator(pad));
}

function rumbleActuator(pad: Gamepad | undefined) {
  const actuator = pad?.vibrationActuator;
  if (typeof actuator?.playEffect !== "function") return;
  if (
    "effects" in actuator &&
    Array.isArray(actuator.effects) &&
    !actuator.effects.includes("dual-rumble")
  )
    return;
  return actuator;
}

export async function playControllerFeedback(
  settings: ControllerSettings,
  kind: keyof typeof effects,
  pad = selectController(connectedControllers(), settings.device),
): Promise<boolean> {
  if (!settings.enabled || !settings.vibration || !document.hasFocus())
    return false;
  const actuator = rumbleActuator(pad);
  if (!actuator) return false;
  const strength = settings.vibration / 100;
  const { duration, strongMagnitude, weakMagnitude } = effects[kind];
  try {
    return (
      (await actuator.playEffect("dual-rumble", {
        duration,
        strongMagnitude: strongMagnitude * strength,
        weakMagnitude: weakMagnitude * strength,
      })) === "complete"
    );
  } catch {
    return false;
  }
}
