import {
  acceptanceChecklist,
  money,
  report,
  workingDate,
  type RunState,
} from "@aspen/core";
import { useMemo } from "react";

function workingDays(days: number) {
  return `${days} working ${Math.abs(days) === 1 ? "day" : "days"}`;
}

export function Comparison({ run }: { run: RunState }) {
  const s = useMemo(() => report(run), [run]);
  const cash = (v: number) => money(v, run.project.currency);
  const date = (day: number) =>
    "D" +
    day +
    " · " +
    workingDate(run.startDate, day, run.project.workingDays);
  const actual = run.status === "completed";
  const margin = run.project.deadlineDays - s.forecastDays;
  const approved = run.log
    .filter((l) => l.type === "decision")
    .reduce((n, l) => n + (l.impact?.cost ?? l.costCents ?? 0), 0);
  const risks = run.log
    .filter((l) => l.type === "risk")
    .reduce((n, l) => n + (l.impact?.cost ?? 0), 0);
  const remaining = s.varianceCents - approved - risks;
  return (
    <>
      <h3 className="subheading">Plan and commitments</h3>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Measure</th>
              <th>Baseline</th>
              <th>Commitment</th>
              <th>{actual ? "Actual" : "Forecast"}</th>
              <th>Variance to plan</th>
              <th>Headroom</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>Cost</th>
              <td>{cash(s.baselineCents)}</td>
              <td>{cash(run.project.budgetCents)} ceiling</td>
              <td>{cash(s.forecastCents)}</td>
              <td>{cash(s.varianceCents)}</td>
              <td>{cash(-s.budgetVarianceCents)}</td>
            </tr>
            <tr>
              <th>Finish</th>
              <td>{date(s.baselineDays)}</td>
              <td>{date(run.project.deadlineDays)} deadline</td>
              <td>{date(s.forecastDays)}</td>
              <td>{workingDays(s.slippage)}</td>
              <td>
                {margin === 0
                  ? "On deadline"
                  : workingDays(Math.abs(margin)) +
                    (margin < 0 ? " overdue" : " early")}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Approved decisions {cash(approved)} · Realized risks {cash(risks)} ·
        Other plan changes {cash(remaining)}
      </p>
      <p className="muted">
        Fixed packages include staff effort. Waiting adds no wages. Overhead is{" "}
        {cash(run.project.overheadCents ?? 0)} per working day, including
        waiting days ({cash(s.overheadCents)} total, already included).{" "}
        {(run.project.overheadCents ?? 0) === 0 &&
          "A longer project can therefore cost the same."}
      </p>
    </>
  );
}

export function Outcomes({ run }: { run: RunState }) {
  const checks = acceptanceChecklist(run);
  const exposures = run.project.events.flatMap((e) =>
    e.options.filter((o) => o.id === run.decisions[e.id] && o.exposure),
  );
  return (
    <>
      <h3 className="subheading">Delivery acceptance</h3>
      <p>
        Schedule completion and defect counts do not certify the agreed scope.
        Deferred items still need evidence.
      </p>
      {checks.map((c, i) => (
        <div className="decision-effects" key={i}>
          <strong>
            {c.name} · {c.status}
          </strong>
          <p>{c.detail}</p>
        </div>
      ))}
      {!!exposures.length && (
        <>
          <h3 className="subheading">Warranty exposure after closure</h3>
          {exposures.map((o) => (
            <p key={o.id}>
              {o.exposure!.probability * 100}% · {o.exposure!.description} This
              exposure is not sampled. No recall has been posted and the project
              has not reopened.
            </p>
          ))}
        </>
      )}
      <h3 className="subheading">What moved the finish?</h3>
      <p>
        Each row compares the forecast immediately before and after the change,
        with future surprises excluded. Parallel work can absorb extra days. A
        later finish means the change extended the controlling sequence of work.
        An unchanged finish means other work still set the date.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Day</th>
              <th>Change</th>
              <th>Forecast finish</th>
              <th>Effect on finish</th>
              <th>Cost change incl. overhead</th>
            </tr>
          </thead>
          <tbody>
            {run.log.map(
              (l, i) =>
                l.impact && (
                  <tr key={i}>
                    <td>D{l.day}</td>
                    <td>{l.message}</td>
                    <td>
                      D{l.impact.before} → D{l.impact.after}
                    </td>
                    <td>
                      {l.impact.after === l.impact.before
                        ? "No change"
                        : Math.abs(l.impact.after - l.impact.before) +
                          " days " +
                          (l.impact.after > l.impact.before
                            ? "later"
                            : "earlier")}
                    </td>
                    <td>{money(l.impact.cost, run.project.currency)}</td>
                  </tr>
                ),
            )}
          </tbody>
        </table>
      </div>
      {!run.log.some((l) => l.impact) && (
        <p>No forecast changes recorded yet.</p>
      )}
    </>
  );
}
