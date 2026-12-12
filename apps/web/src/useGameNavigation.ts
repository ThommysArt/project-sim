import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  connectedControllers,
  controllerBindingLabel,
  controllerCommandBinding,
  controllerCommandDown,
  controllerInput,
  playControllerFeedback,
  selectController,
  type ControllerCommand,
  type ControllerFeedback,
  type ControllerSettings,
} from "../../../packages/world/src/controller";
import { keyboardHints, type GamepadHints } from "./ControlHints";
import {
  defaultControl,
  focusControl,
  focusTargets,
  isAdjustable,
  moveFocus,
  stepControl,
  type MenuDirection,
} from "./navigationFocus";

const commandOrder = [
  "back",
  "menu",
  "map",
  "previousTab",
  "nextTab",
  "interact",
] as const;
const keyboardCommands: Partial<Record<string, ControllerCommand>> = {
  Escape: "back",
  KeyM: "map",
  BracketLeft: "previousTab",
  BracketRight: "nextTab",
};
const repeatDelay = 330;
const repeatInterval = 110;

function controllerScope(root: HTMLElement) {
  return (
    root.querySelector<HTMLElement>('[role="dialog"][aria-modal=true]') ?? root
  );
}

function readHints(pad: Gamepad, settings: ControllerSettings): GamepadHints {
  const label = (command: ControllerCommand) =>
    controllerBindingLabel(
      pad,
      controllerCommandBinding(pad, settings, command),
    );
  const custom = settings.bindings[pad.id];
  return {
    move:
      custom?.up || custom?.down || custom?.left || custom?.right
        ? "Bound directions"
        : pad.mapping === "standard"
          ? "Stick / D-pad"
          : "Stick",
    interact: label("interact"),
    back: label("back"),
    previousTab: label("previousTab"),
    nextTab: label("nextTab"),
    map: label("map"),
    menu: label("menu"),
  };
}

type Options = {
  root: RefObject<HTMLDivElement | null>;
  settings: ControllerSettings;
  screen: string;
  roaming: boolean;
  onMove: (x: number, y: number) => void;
  onCommand: (command: ControllerCommand) => ControllerFeedback | undefined;
};

export function useGameNavigation(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  const [gamepad, setGamepad] = useState<GamepadHints | null>(null);
  const activeHints = useRef<GamepadHints | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const adjustment = useRef<HTMLSelectElement | HTMLInputElement | null>(null);

  function finishAdjustment() {
    if (!adjustment.current) return false;
    adjustment.current.removeAttribute("data-controller-adjusting");
    adjustment.current = null;
    setAdjusting(false);
    return true;
  }

  useLayoutEffect(() => {
    finishAdjustment();
  }, [options.screen]);

  useLayoutEffect(() => {
    const root = options.root.current;
    if (!root || !gamepad || options.roaming) return;
    const scope = controllerScope(root);
    const targets = focusTargets(scope);
    if (!targets.some((element) => element === document.activeElement)) {
      const start = defaultControl(scope, targets, scope !== root);
      if (start) focusControl(start);
    }
  }, [gamepad, options.root, options.roaming, options.screen]);

  useEffect(() => {
    const setHints = (hints: GamepadHints | null) => {
      const current = activeHints.current;
      if (
        current === hints ||
        (current &&
          hints &&
          (Object.keys(current) as (keyof GamepadHints)[]).every(
            (key) => current[key] === hints[key],
          ))
      )
        return;
      activeHints.current = hints;
      setGamepad(hints);
    };
    const useKeyboard = () => {
      finishAdjustment();
      setHints(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        ["Alt", "Control", "Meta", "Shift"].includes(event.key)
      )
        return;
      const wasAdjusting = !!adjustment.current;
      useKeyboard();
      const command = keyboardCommands[event.code];
      if (!command || event.repeat || event.defaultPrevented) return;
      if (command === "back" && wasAdjusting) {
        event.preventDefault();
        return;
      }
      const root = latest.current.root.current;
      const active = event.target;
      if (
        command !== "back" &&
        active instanceof HTMLElement &&
        active.closest("input, select, textarea, [contenteditable=true]")
      )
        return;
      if (
        command === "back" &&
        root?.querySelector("[data-controller-capture]")
      ) {
        root
          .querySelector<HTMLElement>(
            "[data-controller-capture] [aria-pressed=true]",
          )
          ?.click();
        event.preventDefault();
        return;
      }
      if (latest.current.onCommand(command)) event.preventDefault();
    };
    const onPointerMove = (event: PointerEvent) => {
      if (
        activeHints.current &&
        event.pointerType === "mouse" &&
        Math.hypot(event.movementX, event.movementY) > 5
      )
        useKeyboard();
    };

    let frame: number;
    let device: string | undefined;
    let previousSettings: ControllerSettings | undefined;
    let previousScreen = "";
    let previousButtons: boolean[] = [];
    let previousCommands: boolean[] = [];
    let previousDirection: MenuDirection | undefined;
    let previousMotion = false;
    let waitForNeutral = false;
    let nextRepeat = 0;

    const poll = (now: number) => {
      frame = requestAnimationFrame(poll);
      const { root, settings, screen, roaming, onCommand, onMove } =
        latest.current;
      const host = root.current;
      const pad =
        settings.enabled && document.hasFocus()
          ? selectController(connectedControllers(), settings.device)
          : undefined;
      if (!pad || !host) {
        if (device !== undefined) onMove(0, 0);
        device = undefined;
        if (activeHints.current && document.hasFocus()) useKeyboard();
        return;
      }

      const id = `${pad.index}:${pad.id}`;
      const sameDevice = id === device;
      const sameBindings =
        sameDevice && settings.bindings === previousSettings?.bindings;
      const sameScreen = screen === previousScreen;
      const { x, y } = controllerInput(pad, settings);
      const motion = Math.hypot(x, y);
      const moving = motion >= 0.12;
      let direction: MenuDirection | undefined;
      if (motion >= (previousDirection ? 0.18 : 0.29)) {
        direction =
          Math.abs(x) > Math.abs(y)
            ? x < 0
              ? "left"
              : "right"
            : y < 0
              ? "up"
              : "down";
      }
      const buttons = pad.buttons.map(
        (button) => button.pressed || button.value >= 0.5,
      );
      const commands = commandOrder.map((command) =>
        controllerCommandDown(pad, settings, command),
      );
      const newButton = buttons.some(
        (down, index) => down && (!sameDevice || !previousButtons[index]),
      );
      const commandIndex = sameBindings
        ? commands.findIndex((down, index) => down && !previousCommands[index])
        : -1;
      const newDirection =
        direction && (!sameDevice || direction !== previousDirection);
      const navigationTick =
        direction && (newDirection || (sameScreen && now >= nextRepeat));
      if (navigationTick || !sameScreen)
        nextRepeat =
          now + (newDirection || !sameScreen ? repeatDelay : repeatInterval);
      if (
        newButton ||
        newDirection ||
        (moving && (!sameDevice || !previousMotion)) ||
        commandIndex >= 0 ||
        (activeHints.current && !sameBindings)
      )
        setHints(readHints(pad, settings));

      device = id;
      previousSettings = settings;
      previousScreen = screen;
      previousButtons = buttons;
      previousCommands = commands;
      if (roaming && !sameScreen && previousMotion) waitForNeutral = true;
      if (!moving) waitForNeutral = false;
      previousDirection = direction;
      previousMotion = moving;
      if (roaming && !waitForNeutral) onMove(x, y);
      if (commandIndex < 0 && (roaming || !navigationTick)) return;
      if (host.querySelector("[data-controller-capture]")) return;

      const scope = controllerScope(host);
      const edit = adjustment.current;
      if (
        edit &&
        (edit !== document.activeElement ||
          !scope.contains(edit) ||
          edit.disabled)
      )
        finishAdjustment();
      const feedback = (kind: ControllerFeedback | undefined) => {
        if (kind) void playControllerFeedback(settings, kind, pad);
      };
      if (commandIndex >= 0) {
        const command = commandOrder[commandIndex];
        if (
          (command === "back" || command === "interact") &&
          finishAdjustment()
        ) {
          feedback(command === "back" ? "back" : "confirm");
        } else if (command === "interact" && !roaming) {
          const targets = focusTargets(scope);
          const control =
            targets.find((element) => element === document.activeElement) ??
            defaultControl(scope, targets, scope !== host);
          if (!control) return;
          if (isAdjustable(control)) {
            focusControl(control);
            adjustment.current = control;
            control.setAttribute("data-controller-adjusting", "");
            setAdjusting(true);
          } else {
            control.click();
          }
          feedback("confirm");
        } else {
          feedback(onCommand(command));
        }
      } else if (direction && navigationTick && !roaming) {
        const field = adjustment.current;
        const moved = field
          ? stepControl(
              field,
              direction === "left" || direction === "up" ? -1 : 1,
            )
          : moveFocus(scope, direction);
        if (moved) feedback("focus");
      }
    };
    frame = requestAnimationFrame(poll);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", useKeyboard);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    const stopMotion = () => {
      latest.current.onMove(0, 0);
      device = undefined;
      waitForNeutral = true;
    };
    window.addEventListener("blur", stopMotion);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", useKeyboard);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", stopMotion);
    };
  }, []);

  return gamepad
    ? {
        ...gamepad,
        mode: "controller" as const,
        confirm: gamepad.interact,
        navigate: gamepad.move,
        adjusting,
      }
    : keyboardHints;
}
