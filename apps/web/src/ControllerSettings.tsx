import { useEffect, useState } from "react";
import {
  captureControllerBinding,
  connectedControllers,
  defaultControllerSettings,
  playControllerFeedback,
  selectController,
  snapshotController,
  supportsRumble,
  type ControllerAction,
  type ControllerBinding,
  type ControllerSettings as Preferences,
} from "../../../packages/world/src/controller";

const controls = [
  ["up", "Move up", "Axis 2 −"],
  ["down", "Move down", "Axis 2 +"],
  ["left", "Move left", "Axis 1 −"],
  ["right", "Move right", "Axis 1 +"],
  ["interact", "Use station", "Button 1"],
] as const;

function controllerName(pad: Gamepad) {
  return (
    pad.id.replace(/\s*\((?:STANDARD GAMEPAD|Vendor:).*$/i, "").trim() ||
    `Controller ${pad.index + 1}`
  );
}

function deviceKey(device: Preferences["device"]) {
  return device ? JSON.stringify([device.id, device.index]) : "";
}

function bindingLabel(binding: ControllerBinding) {
  return binding.type === "button"
    ? `Button ${binding.index + 1}`
    : `Axis ${binding.index + 1} ${binding.sign > 0 ? "+" : "−"}`;
}

export function ControllerSettings({
  settings,
  onChange,
}: {
  settings: Preferences;
  onChange: (settings: Preferences) => void;
}) {
  const [pads, setPads] = useState(connectedControllers);
  const [capture, setCapture] = useState<ControllerAction | null>(null);
  const [test, setTest] = useState("");
  const pad = selectController(pads, settings.device);
  const available = typeof navigator.getGamepads === "function";
  const rumble = supportsRumble(pad);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = connectedControllers();
      setPads((old) =>
        old.length === current.length &&
        old.every((previous, index) => {
          const next = current[index];
          return (
            previous.id === next.id &&
            previous.index === next.index &&
            previous.mapping === next.mapping &&
            supportsRumble(previous) === supportsRumble(next)
          );
        })
          ? old
          : current,
      );
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!capture || !pad) return;
    const device = { id: pad.id, index: pad.index };
    const current = selectController(connectedControllers(), device);
    if (!current) return;
    const resting = snapshotController(current);
    let frame: number;
    const read = () => {
      if (!document.hasFocus()) {
        setCapture(null);
        return;
      }
      const next = connectedControllers().find(
        (candidate) =>
          candidate.id === device.id && candidate.index === device.index,
      );
      if (next) {
        const binding = captureControllerBinding(next, resting);
        if (binding) {
          onChange({
            ...settings,
            bindings: {
              ...settings.bindings,
              [device.id]: {
                ...settings.bindings[device.id],
                [capture]: binding,
              },
            },
          });
          setCapture(null);
          return;
        }
        frame = requestAnimationFrame(read);
      } else {
        setCapture(null);
      }
    };
    frame = requestAnimationFrame(read);
    return () => cancelAnimationFrame(frame);
  }, [capture, onChange, pad, settings]);

  const tryVibration = async () => {
    setTest("Testing vibration…");
    const played = await playControllerFeedback(settings, "risk");
    setTest(
      played
        ? "Vibration test complete."
        : "The controller did not play the test.",
    );
  };

  return (
    <section
      className="controller-settings"
      aria-labelledby="controller-heading"
    >
      <h3 id="controller-heading">Controller</h3>
      <p role="status">
        {!available
          ? "Controller input is unavailable in this browser."
          : pad
            ? `${controllerName(pad)} connected${rumble ? "" : " · Vibration unavailable"}`
            : settings.device
              ? "Selected controller unavailable. Connect it and press a button, or select Automatic."
              : "Connect a controller and press a button to activate it."}
      </p>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={settings.enabled}
          onChange={(e) => {
            setCapture(null);
            onChange({ ...settings, enabled: e.target.checked });
          }}
        />
        Enable controller input
      </label>
      <div className="controller-options">
        <label>
          Controller device
          <select
            value={
              settings.device && pad
                ? deviceKey(pad)
                : deviceKey(settings.device)
            }
            onChange={(e) => {
              const next = pads.find(
                (candidate) => deviceKey(candidate) === e.target.value,
              );
              setCapture(null);
              setTest("");
              onChange({
                ...settings,
                device: next ? { id: next.id, index: next.index } : null,
              });
            }}
          >
            <option value="">Automatic</option>
            {settings.device && !pad && (
              <option value={deviceKey(settings.device)}>
                Selected controller (disconnected)
              </option>
            )}
            {pads.map((device) => (
              <option key={device.index} value={deviceKey(device)}>
                {controllerName(device)}
                {pads.some(
                  (other) =>
                    other !== device &&
                    controllerName(other) === controllerName(device),
                ) && ` · ${device.index + 1}`}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>
            Stick dead zone <output>{settings.deadZone}%</output>
          </span>
          <input
            aria-label="Stick dead zone"
            type="range"
            min="0"
            max="50"
            value={settings.deadZone}
            onChange={(e) =>
              onChange({ ...settings, deadZone: e.target.valueAsNumber })
            }
          />
        </label>
        <label>
          <span>
            Vibration intensity{" "}
            <output>
              {settings.vibration ? `${settings.vibration}%` : "Off"}
            </output>
          </span>
          <input
            aria-label="Vibration intensity"
            type="range"
            min="0"
            max="100"
            value={settings.vibration}
            onChange={(e) => {
              setTest("");
              onChange({ ...settings, vibration: e.target.valueAsNumber });
            }}
          />
        </label>
      </div>
      <div className="controller-buttons">
        <button
          className="secondary-button"
          disabled={
            !rumble ||
            !settings.enabled ||
            !settings.vibration ||
            test === "Testing vibration…"
          }
          onClick={() => void tryVibration()}
        >
          Test vibration
        </button>
        <button
          className="text-button"
          onClick={() => {
            setCapture(null);
            setTest("");
            onChange(defaultControllerSettings);
          }}
        >
          Restore controller defaults
        </button>
      </div>
      {test && <p role="status">{test}</p>}
      <h4>Bindings</h4>
      <p>
        Use the left stick or D-pad to move and the bottom face button (Cross on
        DualSense) at a station. Bindings are saved for each controller model.
        Release the controls before choosing an action to rebind.
      </p>
      <div className="controller-bindings">
        {controls.map(([action, label, rawDefault]) => {
          const id = pad?.id ?? settings.device?.id;
          const binding =
            id === undefined ? undefined : settings.bindings[id]?.[action];
          let current: string = rawDefault;
          if (binding) current = bindingLabel(binding);
          else if (!pad || pad.mapping === "standard")
            current =
              action === "interact"
                ? "Bottom face button"
                : "Left stick or D-pad";
          return (
            <button
              key={action}
              type="button"
              className="secondary-button"
              disabled={!pad || !settings.enabled}
              aria-pressed={capture === action}
              onClick={() => setCapture(capture === action ? null : action)}
            >
              <strong>{label}</strong>
              <span>{capture === action ? "Waiting for input…" : current}</span>
            </button>
          );
        })}
      </div>
      {capture && (
        <p role="status">
          Press a button or move an axis. Select the same action again to
          cancel.
        </p>
      )}
    </section>
  );
}
