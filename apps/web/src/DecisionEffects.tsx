import {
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
