import { useEffect, type ReactNode } from "react";
import { X, LoaderCircle } from "lucide-react";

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
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", close);
    const before = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector(
      '[role="dialog"]',
    ) as HTMLElement | null;
    dialog?.focus();
    return () => {
      document.removeEventListener("keydown", close);
      before?.focus();
    };
  }, [onClose]);
  return (
    <div
      className="modal-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <section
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
  return new Date(value + "T12:00:00Z").toLocaleDateString("en-GB", {
    ...options,
    timeZone: "UTC",
  });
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
