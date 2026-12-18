import { checkRelease } from "./ReleaseToast";
import { useEffect, useRef, useState } from "react";
import {
  analysisSnapshot,
  achievement,
  wilson,
  type RunState,
  type estimate,
} from "@aspen/core";

const labels = {
  deadline: "Within deadline",
  budget: "Within budget",
  original: "Original acceptance",
  amended: "Amended acceptance",
  jointOriginal: "All three · original",
  jointAmended: "All three · amended",
};
type Counts = ReturnType<typeof estimate>;
export function Estimate({ run }: { run: RunState }) {
  const worker = useRef<Worker | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [seed, setSeed] = useState(17);
  const [samples, setSamples] = useState(250);
  const [busy, setBusy] = useState(false);
  const [instructor, setInstructor] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ counts: Counts; key: string }>();
  const pending = run.project.events.filter((e) => !run.decisions[e.id]);
  const selected = Object.fromEntries(
    pending.map((e) => [e.id, choices[e.id] ?? e.options[0].id]),
  );
  const policy = { choices: selected, seed, samples };
  const key = JSON.stringify([run.version, policy]);
  function cancel() {
    worker.current?.terminate();
    worker.current = null;
    setBusy(false);
  }
  useEffect(() => () => worker.current?.terminate(), []);
  function calculate() {
    cancel();
    setError("");
    try {
      const snapshot = analysisSnapshot(run);
      const w = (worker.current = new Worker(
        new URL("./estimate.worker.ts", import.meta.url),
        { type: "module" },
      ));
      setBusy(true);
      w.onmessage = ({ data }) => {
        if (w !== worker.current) return;
        cancel();
        if (data.error) setError(data.error);
        else setResult({ counts: data.counts, key });
      };
      w.onerror = () => {
        checkRelease();
        cancel();
        setError("Analysis unavailable.");
      };
      w.postMessage({ run: snapshot, policy });
    } catch (e) {
      cancel();
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  const actual = run.status === "completed" ? achievement(run) : null;
  const percent = (p: number) =>
    p.toLocaleString(document.documentElement.lang, {
      style: "percent",
      maximumFractionDigits: 1,
    });
  return (
    <details className="learning">
      <summary>
        {actual ? "Actual achievement" : "Exercise-model estimate"}
      </summary>
      {!actual && (
        <>
          <p>
            Future policy · Keep recorded decisions and use the responses below.
            Assume required approvals are granted. Rerun with the same seed to
            compare alternatives using matched risks.
          </p>
          {!instructor && pending.some((e) => e.id !== run.pendingEventId) && (
            <p translate="no">
              {document.documentElement.lang === "fr"
                ? "Les décisions masquées utilisent par défaut la première réponse du scénario."
                : "Hidden decisions default to the first response in the case."}
            </p>
          )}
          <div className="lesson-fields">
            {pending.some((e) => e.id !== run.pendingEventId) && (
              <label>
                <input
                  type="checkbox"
                  checked={instructor}
                  onChange={(e) => setInstructor(e.target.checked)}
                />
                Instructor view · reveal triggers and responses
              </label>
            )}
            {pending
              .filter((e) => instructor || e.id === run.pendingEventId)
              .map((e) => (
                <label key={e.id}>
                  {e.title}
                  <select
                    value={selected[e.id]}
                    onChange={(ev) =>
                      setChoices({ ...choices, [e.id]: ev.target.value })
                    }
                  >
                    {e.options.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.title}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            <label>
              Analysis seed
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(e.target.valueAsNumber)}
              />
            </label>
            <label>
              Trials
              <select
                value={samples}
                onChange={(e) => setSamples(+e.target.value)}
              >
                {[100, 250, 1000].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <button
              className="secondary-button"
              onClick={busy ? cancel : calculate}
            >
              {busy ? "Cancel analysis" : "Run analysis"}
            </button>
          </div>
          <p>
            Fixed durations and independent case risks only. Teaching
            probabilities are illustrative. Warranty exposure after closure is
            excluded. The 95% Wilson interval measures sampling uncertainty
            only.
          </p>
          {error && <p role="alert">{error}</p>}
          {result && result.key !== key && (
            <p role="status">Outdated result. Run again.</p>
          )}
        </>
      )}
      {(actual || result?.key === key) && (
        <div className="lesson-grid" aria-live="polite">
          {(Object.keys(labels) as (keyof Counts)[]).map((k) => {
            const count = result?.counts[k] ?? 0;
            return (
              <div key={k}>
                {labels[k]}
                <strong>
                  {actual
                    ? actual[k]
                      ? "Met"
                      : "Failed"
                    : percent(count / samples)}
                </strong>
                {!actual && (
                  <small>
                    {count}/{samples} ·{" "}
                    {wilson(count, samples).map(percent).join(" – ")}
                  </small>
                )}
              </div>
            );
          })}
        </div>
      )}
    </details>
  );
}
