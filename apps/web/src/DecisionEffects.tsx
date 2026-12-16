import {
  decisionSummary,
  type ProjectCase,
  type ProjectEvent,
} from "@aspen/core";

export function DecisionEffects({
  project,
  option,
}: {
  project: ProjectCase;
  option: ProjectEvent["options"][number];
}) {
  const summary = decisionSummary(project, option);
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
          <p>{summary.risk.timing}, if triggered</p>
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
