import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { X, LoaderCircle } from "lucide-react";
import { MenuHints, useControlHints } from "./ControlHints";
import { defaultControl, focusControl, focusTargets } from "./navigationFocus";

export function useDialogFocus(
  ref: RefObject<HTMLElement | null>,
  active = true,
) {
  const { mode } = useControlHints();
  const modeAtOpen = useRef(mode);
  modeAtOpen.current = mode;
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!active || !dialog) return;
    const before = document.activeElement;
    const start =
      modeAtOpen.current === "controller" &&
      defaultControl(dialog, focusTargets(dialog), true);
    if (start) focusControl(start);
    else dialog.focus({ preventScroll: true });
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const targets = focusTargets(dialog);
      const position = targets.findIndex(
        (element) => element === document.activeElement,
      );
      if (
        position < 0 ||
        (event.shiftKey ? position === 0 : position === targets.length - 1)
      ) {
        event.preventDefault();
        const target = event.shiftKey ? targets.at(-1) : targets[0];
        target?.focus();
      }
    };
    dialog.addEventListener("keydown", trap);
    return () => {
      dialog.removeEventListener("keydown", trap);
      queueMicrotask(() => {
        if (
          document.activeElement === document.body &&
          before instanceof HTMLElement &&
          before.isConnected
        )
          before.focus({ preventScroll: true });
      });
    };
  }, [active, ref]);
}

export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useDialogFocus(ref);
  return (
    <div
      className="modal-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <section
        ref={ref}
        className={`modal ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header>
          <h2>{title}</h2>
          {onClose && (
            <button
              className="icon-button"
              onClick={onClose}
              aria-label="Close"
            >
              <X />
            </button>
          )}
        </header>
        {children}
        <MenuHints />
      </section>
    </div>
  );
}
export function Loading({ text = "Loading project…" }: { text?: string }) {
  return (
    <div className="loading">
      <LoaderCircle className="spin" />
      <span>{text}</span>
    </div>
  );
}
export function download(name: string, value: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function formatDate(
  value: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  },
) {
  return new Date(value + "T12:00:00Z").toLocaleDateString(
    document.documentElement.lang === "fr" ? "fr-FR" : "en-GB",
    {
      ...options,
      timeZone: "UTC",
    },
  );
}
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function projectArt(id: string) {
  switch (id) {
    case "sensor-prototype":
      return "/assets/sensor.webp";
    case "service-migration":
      return "/assets/migration.webp";
    case "laboratory-installation":
      return "/assets/lab.webp";
    default:
      return "/assets/plans.webp";
  }
}
