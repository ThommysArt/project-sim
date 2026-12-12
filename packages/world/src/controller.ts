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

export const controllerCommands = {
  interact: 0,
  back: 1,
  map: 3,
  previousTab: 4,
  nextTab: 5,
  menu: 9,
} as const;
export type ControllerCommand = keyof typeof controllerCommands;

const bindingsSchema = z.object({
  up: bindingSchema.optional(),
  down: bindingSchema.optional(),
  left: bindingSchema.optional(),
  right: bindingSchema.optional(),
  interact: bindingSchema.optional(),
  back: bindingSchema.optional(),
  map: bindingSchema.optional(),
  previousTab: bindingSchema.optional(),
  nextTab: bindingSchema.optional(),
  menu: bindingSchema.optional(),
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
  return {
    x: length ? (x / length) * strength : 0,
    y: length ? (y / length) * strength : 0,
    interact: controllerCommandDown(pad, settings, "interact"),
  };
}

export function controllerCommandBinding(
  pad: Gamepad,
  settings: ControllerSettings,
  command: ControllerCommand,
): ControllerBinding {
  return (
    settings.bindings[pad.id]?.[command] ?? {
      type: "button",
      index: controllerCommands[command],
    }
  );
}

export function controllerCommandDown(
  pad: Gamepad,
  settings: ControllerSettings,
  command: ControllerCommand,
) {
  return (
    bindingValue(pad, controllerCommandBinding(pad, settings, command)) >= 0.5
  );
}

export function sameControllerBinding(
  a: ControllerBinding,
  b: ControllerBinding,
) {
  return (
    a.type === b.type &&
    a.index === b.index &&
    (a.type === "button" || (b.type === "axis" && a.sign === b.sign))
  );
}

const buttonLabels: Record<string, readonly string[]> = {
  playstation: [
    "×",
    "○",
    "□",
    "△",
    "L1",
    "R1",
    "L2",
    "R2",
    "Create",
    "Options",
  ],
  xbox: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu"],
  nintendo: ["B", "A", "Y", "X", "L", "R", "ZL", "ZR", "−", "+"],
};

export function controllerBindingLabel(
  pad: Gamepad,
  binding: ControllerBinding,
) {
  if (binding.type === "axis")
    return `Axis ${binding.index + 1} ${binding.sign > 0 ? "+" : "−"}`;
  const layout = /dualsense|dualshock|playstation|054c/i.test(pad.id)
    ? "playstation"
    : /xbox|045e/i.test(pad.id)
      ? "xbox"
      : /nintendo|057e/i.test(pad.id)
        ? "nintendo"
        : "";
  const standardButtons = ["↑", "↓", "←", "→"];
  const label =
    pad.mapping === "standard"
      ? (buttonLabels[layout]?.[binding.index] ??
        standardButtons[binding.index - 12])
      : undefined;
  return label ?? `Button ${binding.index + 1}`;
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
  focus: {
    duration: 24,
    strongMagnitude: 0.04,
    weakMagnitude: 0.23,
    priority: 0,
  },
  back: {
    duration: 38,
    strongMagnitude: 0.16,
    weakMagnitude: 0.14,
    priority: 1,
  },
  confirm: {
    duration: 52,
    strongMagnitude: 0.14,
    weakMagnitude: 0.36,
    priority: 1,
  },
  tab: { duration: 62, strongMagnitude: 0.2, weakMagnitude: 0.26, priority: 1 },
  station: {
    duration: 85,
    strongMagnitude: 0.14,
    weakMagnitude: 0.45,
    priority: 1,
  },
  event: {
    duration: 210,
    strongMagnitude: 0.45,
    weakMagnitude: 0.65,
    priority: 2,
  },
  risk: { duration: 460, strongMagnitude: 1, weakMagnitude: 0.75, priority: 3 },
};
export type ControllerFeedback = keyof typeof effects;
let playing: { device: string; until: number; priority: number } | undefined;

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
  kind: ControllerFeedback,
  pad = selectController(connectedControllers(), settings.device),
): Promise<boolean> {
  if (!settings.enabled || !settings.vibration || !document.hasFocus())
    return false;
  const actuator = rumbleActuator(pad);
  if (!actuator || !pad) return false;
  const strength = settings.vibration / 100;
  const { duration, strongMagnitude, weakMagnitude, priority } = effects[kind];
  const device = `${pad.index}:${pad.id}`;
  const now = performance.now();
  if (
    playing?.device === device &&
    playing.until > now &&
    playing.priority > priority
  )
    return false;
  const pulse = { device, until: now + duration, priority };
  playing = pulse;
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
  } finally {
    if (playing === pulse) playing = undefined;
  }
}
