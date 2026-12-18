import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

const releaseCheck = "aspen:check-release";

export function checkRelease() {
  window.dispatchEvent(new Event(releaseCheck));
}

export function ReleaseToast({ hidden }: { hidden: boolean }) {
  const [available, setAvailable] = useState("");
  const [dismissed, setDismissed] = useState("");

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const controller = new AbortController();
    const { signal } = controller;
    let checking = false;
    async function check() {
      if (document.hidden || checking) return;
      checking = true;
      try {
        const response = await fetch("/release.json", {
          cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        });
        if (!response.ok) return;
        const { release } = await response.json();
        if (!signal.aborted && typeof release === "string")
          setAvailable(
            release === import.meta.env.ASPEN_RELEASE ? "" : release,
          );
      } catch {
        // Offline or between deployments. Retry on the next check.
      } finally {
        checking = false;
      }
    }
    const timer = window.setInterval(check, 5 * 60_000);
    document.addEventListener("visibilitychange", check, { signal });
    window.addEventListener("online", check, { signal });
    window.addEventListener("vite:preloadError", check, { signal });
    window.addEventListener(releaseCheck, check, { signal });
    void check();
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  if (hidden || !available || available === dismissed) return null;
  return (
    <div className="toast release-toast" role="status">
      <RefreshCw size={18} aria-hidden />
      <span>A new version is available. Save any edits before reloading.</span>
      <button onClick={() => location.reload()}>Reload</button>
      <button onClick={() => setDismissed(available)}>Dismiss</button>
    </div>
  );
}
