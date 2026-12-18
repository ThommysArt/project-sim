import { useState, useRef } from "react";
import { historyMessage } from "./locale";
import { achievement, report, money, type RunState } from "@aspen/core";

export function Closure({
  run,
  onClose,
  onReports,
  onHome,
}: {
  run: RunState;
  onClose?: () => void;
  onReports?: (compare: boolean) => void;
  onHome?: () => void;
}) {
  const [skip, setSkip] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const result = achievement(run),
    plan = report(run);
  const cash = (v: number) => money(v, run.project);
  const effects = run.log.filter(
    (l) => l.impact && (l.type === "decision" || l.type === "risk"),
  );
  const score = (l: (typeof effects)[number]) =>
    Math.abs(l.impact!.cost) / Math.max(1, run.project.budgetCents) +
    Math.abs(l.impact!.after - l.impact!.before) / run.project.deadlineDays;
  const final = run.project.tasks.filter(
    (t) => run.activities[t.id].finishDay === run.day,
  );
  const exposure = run.project.events.flatMap((e) =>
    e.options
      .filter((o) => o.id === run.decisions[e.id] && o.exposure)
      .map((o) => o.exposure!),
  );
  return (
    <section
      aria-label="Project outcome"
      className={
        "learning closure" +
        (onClose ? " ending" : "") +
        (!skip && onClose ? " reveal" : "")
      }
    >
      {onClose && (
        <div className="button-row">
          {!skip && (
            <button
              autoFocus
              className="text-button"
              onClick={() => {
                closeButton.current?.focus();
                setSkip(true);
              }}
            >
              Skip animation
            </button>
          )}
          <button ref={closeButton} className="text-button" onClick={onClose}>
            Close summary
          </button>
        </div>
      )}
      <p>
        ✓ {run.project.tasks.length} activities archived ·{" "}
        {final.map((t) => t.name).join(" · ")}
      </p>
      <h2>
        {result.original
          ? "Work complete · Original criteria met"
          : result.amended
            ? "Work complete · Approved concessions"
            : "Work complete · Unresolved acceptance"}
      </h2>
      <div className="lesson-grid">
        <div>
          {result.deadline ? "Within deadline" : "Overdue"}
          <strong>
            D{run.day} / D{run.project.deadlineDays}
          </strong>
          Baseline D{plan.baselineDays}
        </div>
        <div>
          <span className={result.budget ? undefined : "negative"}>
            {result.budget ? "Budget headroom" : "Over budget"} ·{" "}
            {cash(Math.abs(run.project.budgetCents - run.spentCents))}
          </span>
          <strong>
            {cash(run.spentCents)} / {cash(run.project.budgetCents)}
          </strong>
          Baseline {cash(plan.baselineCents)}
        </div>
      </div>
      <p>Escaped defects · {run.escapedDefects}</p>
      {exposure.map((e, i) => (
        <p key={i}>
          Warranty exposure · {e.probability * 100}% · {e.description}
        </p>
      ))}
      {effects
        .sort((a, b) => score(b) - score(a))
        .slice(0, 3)
        .map((l, i) => (
          <p key={i}>
            <span translate="no">{historyMessage(run, l)}</span> · D
            {l.impact!.before} → D{l.impact!.after} · {cash(l.impact!.cost)}
          </p>
        ))}
      {onReports && (
        <div className="button-row">
          <button className="primary-button" onClick={() => onReports(false)}>
            Review debrief
          </button>
          <button className="secondary-button" onClick={() => onReports(true)}>
            Compare replay
          </button>
          <button className="text-button" onClick={onHome}>
            Return to projects
          </button>
        </div>
      )}
    </section>
  );
}
