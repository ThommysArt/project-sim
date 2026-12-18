import { useMemo } from "react";
import {
  money,
  previewDecision,
  type RunState,
  decisionSummary,
  type ProjectCase,
  type ProjectEvent,
} from "@aspen/core";
import { translate, useLanguage } from "./locale";

export function DecisionEffects({
  project,
  option,
}: {
  project: ProjectCase;
  option: ProjectEvent["options"][number];
}) {
  const summary = decisionSummary(project, option);
  const french = useLanguage() === "fr";
  const gate = option.risk?.atTaskId;
  const task = [...project.tasks, ...option.effects.addTasks].find(
    (t) => t.id === gate,
  );
  return (
    <section className="decision-effects" aria-label="Decision effects">
      <h4>Defined effects</h4>
      <ul>
        {summary.immediate.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
      {option.exposure && (
        <p>
          After delivery · {option.exposure.probability * 100}% exposure.{" "}
          {option.exposure.description} This does not change the project
          forecast.
        </p>
      )}
      {summary.risk && (
        <>
          <h4>Risk exposure: {summary.risk.probability}</h4>
          {french ? (
            <p translate="no">
              {gate
                ? "Si le risque se réalise, ses effets s’appliquent avant le début de l’activité « " +
                  (project.origin === "teaching"
                    ? translate(task?.name ?? gate)
                    : (task?.name ?? gate)) +
                  " »."
                : "Si le risque se réalise, ses effets s’appliquent dès la confirmation de la décision."}
            </p>
          ) : (
            <p>{summary.risk.timing}, if triggered</p>
          )}
          <ul>
            {summary.risk.effects.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </>
      )}
      <p className="footnote">
        Activity changes are not necessarily project delays: dependencies and
        resource availability determine the finish date.
      </p>
    </section>
  );
}

// Only include the selected response and known commitments. A hypothetical
// choice must never reveal the run's hidden draw or a later event.
export function DecisionBudget({
  run,
  optionId,
}: {
  run: RunState;
  optionId: string;
}) {
  const projection = useMemo(() => {
    try {
      return previewDecision(run, optionId);
    } catch {
      // Invalid imported effects are rejected on confirmation. Keep other
      // choices reachable even when this option cannot be projected.
      return null;
    }
  }, [run, optionId]);
  if (!projection)
    return <p role="status">Forecast unavailable for this response.</p>;
  const margin = run.project.budgetCents - projection.spentCents;
  return (
    <div className="decision-budget" role="status">
      <span>
        Forecast at completion · {money(projection.spentCents, run.project)}
      </span>
      <strong className={margin < 0 ? "negative" : undefined}>
        {margin < 0 ? "Forecast over budget" : "Budget headroom"} ·{" "}
        {money(Math.abs(margin), run.project)}
      </strong>
      <small>Excludes future decisions and risks that have not occurred.</small>
    </div>
  );
}
