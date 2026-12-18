import { ReportButton, Overview, Register } from "./Management";
import { archive, historyCsv, snapshot } from "./reporting";
import { useLanguage } from "./locale";
import { charterText, type PlanAction } from "@aspen/core";
import { SupplierOutcome, supplierCase } from "./Supplier";
import { Comparison, Outcomes } from "./Outcomes";
import { stationRoom } from "../../../packages/world/src/stations";
import { crewPortraits } from "../../../packages/world/src/crew";
import { useMemo, useState, useLayoutEffect } from "react";
import {
  Download,
  FileText,
  RotateCcw,
  Check,
  Clock,
  AlertTriangle,
  MapPin,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import {
  baseline,
  forecast,
  report,
  money,
  type RunState,
  type Task,
} from "@aspen/core";
import { activityLabel, dependenciesMet, linkLabel } from "@aspen/core";
import { download } from "./ui";
import { DecisionEffects } from "./DecisionEffects";
import { ScheduleChart } from "./ScheduleChart";
import { capacity } from "@aspen/core";
import { AvailabilityPanel } from "./Availability";
import { Estimate } from "./Estimate";
import { historyMessage, translate, narrative, scheduleText } from "./locale";
import { Closure } from "./Closure";
import { Table2, ChartGantt, Network } from "lucide-react";

const views = [
  ["Table", Table2],
  ["Gantt chart", ChartGantt],
  ["Network diagram", Network],
] as const;

export function Activities({
  run,
  onTask,
}: {
  run: RunState;
  onTask: (task: Task) => void;
}) {
  const [view, setView] = useState<(typeof views)[number][0]>("Table");
  const plan = useMemo(
      () => baseline(run.original, run.startDate),
      [run.original, run.startDate],
    ),
    projection = useMemo(() => forecast(run), [run]);
  return (
    <section className="workspace-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PROJECT PLAN</p>
          <h2>Activities</h2>
          <p>
            Select an activity to inspect dependencies, prioritize unstarted
            work or defer a ready activity without delaying the forecast.
            {run.priorityId && (
              <>
                {" "}
                First in line:{" "}
                {run.project.tasks.find((t) => t.id === run.priorityId)?.name}.
              </>
            )}
          </p>
        </div>
        <span className="outline-pill">
          {run.project.tasks.length} activities
        </span>
      </div>
      <div className="schedule-switch" role="group" aria-label="Activity view">
        {views.map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={view === name}
            onClick={() => setView(name)}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </div>
      {view !== "Table" ? (
        <ScheduleChart
          key={view}
          view={view}
          run={run}
          plan={plan}
          projection={projection}
          onTask={onTask}
        />
      ) : (
        <div className="activity-timeline">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Predecessors</th>
                  <th>Resources</th>
                  <th>Progress</th>
                  <th>Baseline</th>
                  <th>{run.status === "completed" ? "Actual" : "Forecast"}</th>
                  <th>Station</th>
                </tr>
              </thead>
              <tbody>
                {run.project.tasks.map((t) => {
                  const a = run.activities[t.id],
                    p = plan.activities[t.id],
                    f = projection.activities[t.id];
                  return (
                    <tr
                      key={t.id}
                      onClick={() => onTask(t)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") onTask(t);
                      }}
                    >
                      <td>
                        <span className={`status-symbol ${a.status}`}>
                          {a.status === "done" ? (
                            <Check size={16} />
                          ) : a.status === "active" ? (
                            <Clock size={16} />
                          ) : (
                            t.id
                          )}
                        </span>
                        <strong>{t.name}</strong>
                      </td>
                      <td>
                        {t.predecessors.map((p) => linkLabel(p)).join(", ") ||
                          "None"}
                      </td>
                      <td>
                        {t.supplierWait
                          ? "Supplier wait · no staff"
                          : t.resources.join(", ") || "Unassigned"}
                      </td>
                      <td>
                        <div className="inline-progress">
                          <i
                            style={{
                              width: `${(a.worked / t.duration) * 100}%`,
                            }}
                          />
                        </div>
                        <small>
                          {activityLabel(run, t)} · {a.worked}/{t.duration}{" "}
                          working days
                        </small>
                      </td>
                      <td>
                        {p
                          ? `D${p.startDay}–${p.finishDay}`
                          : "Added by decision"}
                      </td>
                      <td>
                        D{f.startDay}–{f.finishDay}
                      </td>
                      <td>
                        <span className="station-tag">
                          <MapPin size={12} />
                          {stationRoom(run, t)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <p className="footnote">
        Choose an activity to inspect its cost, dependencies and decision
        history.
      </p>
    </section>
  );
}

export function Resources({
  run,
  onPlan,
  busy,
}: Parameters<typeof AvailabilityPanel>[0]) {
  const projection = useMemo(() => forecast(run), [run]);
  const days = Array.from(
    { length: Math.min(projection.day, 90) },
    (_, i) => i + 1,
  );
  return (
    <section className="workspace-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PROJECT TEAM</p>
          <h2>Resources</h2>
          <p>
            Each activity reserves its assigned resources for its full
            productive duration.
          </p>
        </div>
      </div>
      <AvailabilityPanel run={run} onPlan={onPlan} busy={busy} />
      <div className="table-scroll">
        <table className="resource-table">
          <thead>
            <tr>
              <th>Resource</th>
              <th>Capacity</th>
              <th>Assigned activities</th>
              <th>Working days reserved</th>
            </tr>
          </thead>
          <tbody>
            {run.project.resources.map((r) => {
              const tasks = run.project.tasks.filter((t) =>
                t.resources.includes(r.id),
              );
              return (
                <tr key={r.id}>
                  <td>
                    <img
                      className="resource-crew"
                      src={
                        crewPortraits[
                          1 +
                            (run.project.resources.indexOf(r) %
                              (crewPortraits.length - 1))
                        ]
                      }
                      alt=""
                    />
                    <strong>{r.name}</strong>
                  </td>
                  <td>
                    {r.capacity} concurrent{" "}
                    {r.capacity === 1 ? "activity" : "activities"}
                  </td>
                  <td>
                    {tasks.map((t) => t.name).join(" · ") || "No assignments"}
                  </td>
                  <td>{tasks.reduce((sum, t) => sum + t.duration, 0)} days</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h3 className="subheading">Resource schedule</h3>
      <div className="resource-heatmap table-scroll">
        <div
          className="heatmap-grid"
          style={{ gridTemplateColumns: `180px repeat(${days.length},32px)` }}
        >
          <span>Working day</span>
          {days.map((d) => (
            <span key={d}>{d}</span>
          ))}
          {run.project.resources.map((r) => (
            <div className="heatmap-row" key={r.id}>
              <strong>{r.name}</strong>
              {days.map((day) => {
                const tasks = run.project.tasks.filter(
                  (t) =>
                    t.resources.includes(r.id) &&
                    !projection.activities[t.id].pausedDays?.includes(day) &&
                    projection.activities[t.id].startDay! <= day &&
                    projection.activities[t.id].finishDay! >= day,
                );
                return (
                  <span
                    key={day}
                    title={
                      capacity(run, r.id, day) +
                      "/" +
                      r.capacity +
                      " · " +
                      (tasks.map((t) => t.name).join(", ") ||
                        (capacity(run, r.id, day)
                          ? "Available"
                          : "Unavailable"))
                    }
                    className={tasks.length ? "reserved" : ""}
                  >
                    {tasks.length ||
                      (capacity(run, r.id, day) < r.capacity ? "⊘" : "")}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {projection.day > 90 && (
        <p className="footnote">
          The resource view shows the first 90 working days.
        </p>
      )}
    </section>
  );
}

export function Budget({ run }: { run: RunState }) {
  const projection = useMemo(() => forecast(run), [run]);
  const variance = projection.spentCents - run.project.budgetCents;
  return (
    <section className="workspace-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PROJECT FINANCES</p>
          <h2>Budget</h2>
          <p>
            Work-package costs accrue during productive days. Decisions can add
            direct costs.
          </p>
        </div>
      </div>
      <div className="report-metrics">
        <div>
          <span>Budget ceiling</span>
          <strong>
            {money(run.project.budgetCents, run.project.currency)}
          </strong>
        </div>
        <div>
          <span>Spent to date</span>
          <strong>{money(run.spentCents, run.project.currency)}</strong>
        </div>
        <div>
          <span>
            {run.status === "completed"
              ? "Final cost"
              : "Forecast at completion"}
          </span>
          <strong>{money(projection.spentCents, run.project.currency)}</strong>
        </div>
        <div className={variance > 0 ? "negative" : "positive"}>
          <span>
            {run.status === "completed"
              ? variance > 0
                ? "Over budget"
                : "Contingency left"
              : variance > 0
                ? "Forecast over budget"
                : "Forecast contingency left"}
          </span>
          <strong>{money(Math.abs(variance), run.project.currency)}</strong>
        </div>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Activity</th>
              <th>Original allocation</th>
              <th>Current allocation</th>
              <th>Spent</th>
              <th>Remaining</th>
            </tr>
          </thead>
          <tbody>
            {run.project.tasks.map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td>
                  {money(
                    run.original.tasks.find((a) => a.id === t.id)?.costCents ||
                      0,
                    run.project.currency,
                  )}
                </td>
                <td>{money(t.costCents, run.project.currency)}</td>
                <td>
                  {money(run.activities[t.id].spentCents, run.project.currency)}
                </td>
                <td>
                  {money(
                    t.costCents - run.activities[t.id].spentCents,
                    run.project.currency,
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Comparison run={run} />
      <h3 className="subheading">Direct decision costs</h3>
      {run.log.filter((l) => l.type === "decision" && l.costCents).length ? (
        run.log
          .filter((l) => l.type === "decision" && l.costCents)
          .map((l, i) => (
            <div className="ledger-row" key={i}>
              <span>
                Day {l.day} ·{" "}
                <span translate="no">{historyMessage(run, l)}</span>
              </span>
              <strong>{money(l.costCents!, run.project.currency)}</strong>
            </div>
          ))
      ) : (
        <p className="muted">No direct decision costs recorded.</p>
      )}
    </section>
  );
}

const guidance: Record<string, [string, string, string]> = {
  "Supply chain": [
    "Buyer",
    "Late delivery can hold up assembly or installation.",
    "Check lead times and identify approved alternatives.",
  ],
  Resources: [
    "Project manager",
    "Missing specialist capacity can delay work.",
    "Confirm availability and arrange qualified backup.",
  ],
  Quality: [
    "Quality lead",
    "Failed checks may add rework or limit acceptance.",
    "Review specifications and allow time for verification.",
  ],
  Client: [
    "Client liaison",
    "Changes may reduce scope or delay acceptance.",
    "Confirm commitments and agree how to approve any concession.",
  ],
  Security: [
    "Security reviewer",
    "A control gap can delay release.",
    "Review access and plan remediation before release.",
  ],
  Performance: [
    "Platform engineer",
    "Insufficient capacity may cause timeouts and repeat writes.",
    "Benchmark throughput and check retry handling.",
  ],
  "Site conditions": [
    "Site engineer",
    "Site constraints may block installation.",
    "Confirm clearance, utilities and required approvals.",
  ],
};
export function Risks({
  run,
  onPlan,
  busy,
}: {
  run: RunState;
  onPlan: (a: import("@aspen/core").PlanAction) => void;
  busy: boolean;
}) {
  const [instructor, setInstructor] = useState(false);
  const reveal = instructor || run.status === "completed";
  const lang = useLanguage();
  return (
    <section className="workspace-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">RISK REGISTER</p>
          <h2>Events and decisions</h2>
          <p>
            Scenario issues occur when their work becomes ready unless
            mitigated. Percentages describe conditional consequences only.
          </p>
          {run.status !== "completed" && (
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={instructor}
                onChange={(e) => setInstructor(e.target.checked)}
              />
              Instructor view · reveal triggers and responses
            </label>
          )}
        </div>
      </div>
      {instructor && (
        <button
          className="secondary-button"
          translate="no"
          onClick={() =>
            download(
              run.original.id + "-instructor.md",
              charterText(run.original, {
                start: run.startDate,
                fr: lang === "fr",
                local: (s) => narrative(run, s),
                instructor: true,
              }),
              "text/markdown",
            )
          }
        >
          {lang === "fr"
            ? "Charte avec annexe formateur"
            : "Charter with instructor appendix"}
        </button>
      )}
      {run.project.events.length ? (
        <div className="risk-register">
          {run.project.events.map((event) => {
            const selected = event.options.find(
              (o) => run.decisions[event.id] === o.id,
            );
            const current = run.pendingEventId === event.id;
            const show = reveal || !!selected || current;
            const early = event.options.find((o) => o.reserveEarly);
            const [, impact, mitigation] = guidance[event.category] ?? [
              "Project manager",
              "Work may need replanning.",
              "Review the affected work with its owner.",
            ];
            const realized = run.log.some(
              (l) => l.type === "risk" && l.eventId === event.id,
            );
            const residual =
              selected?.exposure ||
              (selected?.risk &&
              !realized &&
              !run.observedRisks?.includes(event.id) &&
              run.status !== "completed" &&
              selected.risk.atTaskId &&
              run.activities[selected.risk.atTaskId]?.startDay === null
                ? selected.risk
                : undefined);
            return (
              <article
                className={`risk-entry ${run.pendingEventId === event.id ? "pending" : ""}`}
                key={event.id}
              >
                <div className="risk-entry-title">
                  <span className="event-icon">
                    <AlertTriangle />
                  </span>
                  <div>
                    <span className="eyebrow">{event.category}</span>
                    <h3>{show ? event.title : impact}</h3>
                  </div>
                  <span className="outline-pill">
                    {selected
                      ? residual
                        ? "Resolved · residual risk"
                        : realized
                          ? "Resolved · risk occurred"
                          : "Resolved"
                      : current
                        ? "Open issue"
                        : "Known risk"}
                  </span>
                </div>
                <p>
                  Owner ·{" "}
                  {run.followUps?.[
                    run.log.findIndex(
                      (l) => l.type === "event" && l.eventId === event.id,
                    )
                  ]?.role ||
                    (lang === "fr" ? "Non attribué" : "Unassigned")}{" "}
                  ·{" "}
                  {selected
                    ? "Response recorded"
                    : current
                      ? "Occurring now"
                      : "Expected in this scenario"}
                </p>
                <p>{selected ? selected.title : mitigation}</p>
                {residual && (
                  <p>
                    {residual.probability * 100}% exposure ·{" "}
                    {selected?.exposure?.description ?? selected?.description}
                  </p>
                )}
                {early && !selected && !current && (
                  <button
                    className="secondary-button"
                    disabled={busy || run.status !== "running"}
                    onClick={() =>
                      onPlan({ kind: "reserve", target: event.id })
                    }
                  >
                    Reserve qualified cover ·{" "}
                    {money(
                      early.effects.immediateCostCents,
                      run.project.currency,
                    )}{" "}
                    now
                  </button>
                )}
                {early && !selected && !current && (
                  <p>
                    Prepay an equally qualified substitute for the absence. This
                    prevents a wait without increasing normal team capacity. The
                    payment is committed immediately.
                  </p>
                )}
                {show && <p>{event.description}</p>}
                {reveal && (
                  <>
                    <small>
                      Trigger: before{" "}
                      {
                        run.project.tasks.find((t) => t.id === event.taskId)
                          ?.name
                      }
                    </small>
                    <details>
                      <summary>
                        Defined responses <ChevronDown size={15} />
                      </summary>
                      {event.options.map((option) => (
                        <div className="risk-option" key={option.id}>
                          <strong>
                            {option.title}
                            {run.decisions[event.id] === option.id && (
                              <Check size={15} />
                            )}
                          </strong>
                          <p>{option.description}</p>
                        </div>
                      ))}
                    </details>
                  </>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <AlertTriangle />
          <h3>No risk events defined</h3>
          <p>
            This imported case has no approved event rules yet. Add them in the
            case editor before starting a new run.
          </p>
        </div>
      )}
    </section>
  );
}

export function Reports({
  runId,
  onPlan,
  busy,
  run,
  otherRuns,
  onReplay,
}: {
  run: RunState;
  runId: string;
  onPlan: (a: PlanAction) => void;
  busy: boolean;
  otherRuns: { _id: string; state: RunState; title: string }[];
  onReplay: () => void;
}) {
  const language = useLanguage();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [runId]);
  const s = useMemo(
    () => snapshot(run, runId, language),
    [run, runId, language],
  );
  const { summary, plan } = s;
  const [compareId, setCompareId] = useState(""),
    [hover, setHover] = useState<number | null>(null),
    [debrief, setDebrief] = useState<string>(""),
    [loading, setLoading] = useState(false);
  const candidates = otherRuns.filter(
    (r) =>
      r.state.original.id === run.original.id &&
      r.state.project.currency === run.project.currency &&
      r.state.seed === run.seed &&
      r.state !== run,
  );
  const compared = candidates.find((r) => r._id === compareId)?.state;
  const maxDay = Math.max(plan.day, run.day, compared?.day || 0, 1),
    maxCost = Math.max(
      plan.spentCents,
      run.spentCents,
      compared?.spentCents || 0,
      1,
    );
  const point = (d: number, c: number) =>
    `${65 + (d / maxDay) * 830},${270 - (c / maxCost) * 220}`;
  const line = (state: RunState) =>
    state.snapshots.map((p) => point(p.day, p.spentCents)).join(" ");
  const exportReport = () =>
    download(
      run.original.id + "-run.json",
      archive(s, run),
      "application/json",
    );
  const csv = () =>
    download(
      run.original.id + "-history.csv",
      historyCsv(s),
      "text/csv;charset=utf-8",
    );
  const explain = async () => {
    setLoading(true);
    try {
      const lines =
        document.documentElement.lang === "fr"
          ? [
              narrative(run, run.original.title),
              (run.status === "completed" ? "Durée réelle" : "Durée prévue") +
                " : " +
                scheduleText("duration", summary.forecastDays) +
                ". Durée de référence : " +
                scheduleText("duration", summary.baselineDays) +
                ".",
              "Écart par rapport au calendrier de référence : " +
                scheduleText("finish.change", summary.slippage) +
                ". Défauts non détectés : " +
                summary.escapedDefects +
                ".",
            ]
          : [
              run.original.title,
              `${run.status === "completed" ? "Actual duration" : "Forecast completion"}: ${summary.forecastDays} working days. Baseline: ${summary.baselineDays} days.`,
              `Schedule slippage: ${summary.slippage} working days. Escaped defects recorded: ${summary.escapedDefects}.`,
            ];
      const events = run.log.filter((entry) =>
        ["event", "decision", "risk"].includes(entry.type),
      );
      let available = true;
      for (const entry of events) {
        lines.push(
          translate("Day") +
            " " +
            entry.day +
            " · " +
            historyMessage(run, entry),
        );
        if (entry.type === "event" && available) {
          try {
            const { inference } = await import("./imports/inference");
            const label = await inference().classifyEvent(entry.message);
            lines.push(
              translate("Suggested category for review: ") + translate(label),
            );
          } catch {
            available = false;
            lines.push(translate("Local classification unavailable."));
          }
        }
      }
      if (!events.length)
        lines.push(translate("No event decisions have been recorded yet."));
      setDebrief(lines.join("\n\n"));
    } catch (error) {
      setDebrief(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  };
  return (
    <section className="workspace-panel reports-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">
            {run.status === "completed" ? "FINAL REPORT" : "LIVE REPORT"}
          </p>
          <h2>
            {run.status === "completed"
              ? "Project debrief"
              : "Performance and causes"}
          </h2>
          <p>
            {run.original.title} · Replay seed {run.seed}
          </p>
        </div>
        <div className="button-row">
          <ReportButton s={s} />
          <button
            translate="no"
            title={
              language === "fr"
                ? "Archive d’analyse avec règles du scénario. Tirages masqués retirés. Reprise impossible."
                : "Analysis archive with scenario rules. Hidden draws removed. Not resumable."
            }
            className="secondary-button"
            onClick={exportReport}
          >
            <Download size={16} />
            {language === "fr"
              ? "Exporter les données de simulation (JSON)"
              : "Export simulation data (JSON)"}
          </button>
          <button className="secondary-button" onClick={csv}>
            <FileText size={16} />
            History CSV
          </button>
          <button className="secondary-button" onClick={onReplay}>
            <RotateCcw size={16} />
            Replay case
          </button>
        </div>
      </div>
      <Overview s={s} />
      <Register s={s} run={run} onPlan={onPlan} busy={busy} />
      {run.status === "completed" && <Closure run={run} />}
      <div id="report-analysis">
        <Estimate run={run} />
      </div>
      {!!run.availability?.length && (
        <details className="learning">
          <summary>Resource availability</summary>
          <AvailabilityPanel run={run} />
        </details>
      )}
      <div id="report-cost" />
      <Comparison run={run} />
      <div className="report-chart-header">
        <h3>Cumulative cost</h3>
        <label>
          Compare a replay
          <select
            id="compare-replay"
            value={compareId}
            onChange={(e) => setCompareId(e.target.value)}
          >
            <option value="">Choose another run</option>
            {candidates.map((r) => (
              <option key={r._id} value={r._id}>
                {r.title} · day {r.state.day} ·{" "}
                {money(r.state.spentCents, r.state.project.currency)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="report-chart">
        <svg
          viewBox="0 0 940 315"
          role="img"
          aria-label="Cumulative cost by working day, baseline and actual"
        >
          <g>
            {[0, 0.25, 0.5, 0.75, 1].map((p) => (
              <g key={p}>
                <line
                  x1="65"
                  x2="895"
                  y1={270 - p * 220}
                  y2={270 - p * 220}
                  stroke="rgba(255,255,255,.09)"
                />
                <text
                  x="55"
                  y={275 - p * 220}
                  textAnchor="end"
                  fill="#b7c8e8"
                  fontSize="12"
                >
                  {Math.round((maxCost * p) / 100)}
                </text>
              </g>
            ))}
          </g>
          <polyline
            points={line(plan)}
            fill="none"
            stroke="#92a6ce"
            strokeWidth="2"
            strokeDasharray="7 5"
          />
          <polyline
            points={line(run)}
            fill="none"
            stroke="#50e7fd"
            strokeWidth="3"
          />
          {compared && (
            <polyline
              points={line(compared)}
              fill="none"
              stroke="#cd9bfa"
              strokeWidth="3"
            />
          )}
          {[0, 0.25, 0.5, 0.75, 1].map((p) => (
            <text
              key={p}
              x={65 + p * 830}
              y="300"
              textAnchor="middle"
              fill="#b7c8e8"
              fontSize="12"
            >
              D{Math.round(maxDay * p)}
            </text>
          ))}
          {run.snapshots.map((p, i) => (
            <circle
              key={p.day}
              cx={65 + (p.day / maxDay) * 830}
              cy={270 - (p.spentCents / maxCost) * 220}
              r={hover === i ? 6 : 4}
              fill="#50e7fd"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <title>
                Day {p.day}: {money(p.spentCents, run.project.currency)}
              </title>
            </circle>
          ))}
        </svg>
        <div className="chart-legend">
          <span>
            <i style={{ background: "#92a6ce" }} />
            Baseline
          </span>
          <span>
            <i style={{ background: "#50e7fd" }} />
            This run
          </span>
          {compared && (
            <span>
              <i style={{ background: "#cd9bfa" }} />
              Selected replay
            </span>
          )}
          <span>
            {hover !== null
              ? `Day ${run.snapshots[hover].day}: ${money(run.snapshots[hover].spentCents, run.project.currency)}`
              : "Hover over actual points to inspect cost."}
          </span>
        </div>
      </div>
      {compared && (
        <div className="comparison-note">
          Selected replay: {compared.day} working days elapsed,{" "}
          {money(compared.spentCents, run.project.currency)} spent,{" "}
          {compared.escapedDefects} escaped defects. Same case ID and seed;
          inspect each run’s frozen case definition when comparing edited cases.
        </div>
      )}
      {supplierCase(run) && run.decisions["supplier-delay"] && (
        <>
          <h3 className="subheading">Supplier briefing</h3>
          <SupplierOutcome run={run} />
        </>
      )}
      <div id="report-outcomes">
        <Outcomes run={run} />
      </div>
      <h3 className="subheading">Decision effects and outcomes</h3>
      {run.project.events
        .filter((event) => run.decisions[event.id])
        .map((event) => {
          const option = event.options.find(
            (o) => o.id === run.decisions[event.id],
          );
          if (!option) return null;
          const realized = run.log.filter(
            (entry) => entry.eventId === event.id && entry.type === "risk",
          );
          const queued =
            option.risk?.atTaskId &&
            !run.observedRisks?.includes(event.id) &&
            run.activities[option.risk.atTaskId]?.status === "waiting";
          return (
            <details className="decision-effects" key={event.id} open>
              <summary>
                {event.title} — {option.title}
              </summary>
              <DecisionEffects project={run.project} option={option} />
              {option.risk && (
                <p>
                  <strong>Observed outcome: </strong>
                  {realized.length
                    ? realized
                        .map(
                          (entry) =>
                            translate("Day") +
                            " " +
                            entry.day +
                            " · " +
                            historyMessage(run, entry),
                        )
                        .join(" ")
                    : run.status === "completed"
                      ? "This risk did not occur in this run. The defined exposure still matters when comparing decisions."
                      : queued
                        ? "Awaiting the affected activity; no consequence recorded yet."
                        : "No consequence recorded yet; this is not a guarantee of success."}
                </p>
              )}
            </details>
          );
        })}
      <div className="debrief-section">
        <div>
          <h3>Optional language analysis</h3>
          <p>
            The effects and outcomes above come directly from simulation rules.
            Optional local classification downloads 297 MB on first use, plus
            the WASM runtime.
          </p>
        </div>
        <button
          className="secondary-button"
          disabled={loading}
          onClick={explain}
        >
          <Sparkles size={16} />
          {loading ? "Analysing locally…" : "Analyse locally"}
        </button>
      </div>
      {debrief && (
        <div translate="no" className="debrief-text">
          {debrief}
        </div>
      )}
      <h3 className="subheading">Resource bottlenecks</h3>
      {summary.bottlenecks.length ? (
        summary.bottlenecks.map((b) => (
          <div className="decision-effects" key={b.task}>
            <strong>
              {b.task} · {b.days} blocked working days
            </strong>
            {b.waits.map((w, i) => (
              <p key={i}>
                D{w.start}–D{w.start + w.days - 1} · {w.resource} held by{" "}
                {w.holders
                  .map((id) => run.project.tasks.find((t) => t.id === id)?.name)
                  .join(", ")}
                .{" "}
                {w.finishGain === undefined
                  ? "Finish impact not estimated."
                  : w.finishGain === 0
                    ? "Independent cover for this activity would not have moved the forecast finish."
                    : "Independent cover would have moved the forecast finish " +
                      Math.abs(w.finishGain) +
                      " days " +
                      (w.finishGain > 0 ? "earlier." : "later.")}{" "}
                {w.priorityGain !== undefined
                  ? w.priorityGain === 0
                    ? "Prioritizing this work would leave the finish unchanged."
                    : "Prioritizing this work would move the forecast " +
                      Math.abs(w.priorityGain) +
                      " days " +
                      (w.priorityGain > 0 ? "earlier." : "later.")
                  : w.competing
                    ? "Compare giving this activity priority before dispatch."
                    : "Active work cannot be interrupted. Set priorities before the other assignment starts."}
              </p>
            ))}
          </div>
        ))
      ) : (
        <p className="muted">
          No resource contention has been recorded in this run.
        </p>
      )}
      <h3 id="report-history" className="subheading">
        Cause and decision history
      </h3>
      <div className="history-log">
        {run.log.length ? (
          run.log.map((l, i) => (
            <div
              id={"history-H" + (i + 1)}
              key={i}
              className={`history-item ${l.type}`}
            >
              <span className="history-day">D{l.day}</span>
              <span className="history-type">{l.type}</span>
              <p translate="no">{historyMessage(run, l)}</p>
            </div>
          ))
        ) : (
          <p className="muted">
            Advance the calendar to begin recording project history.
          </p>
        )}
      </div>
      <button
        className="secondary-button"
        onClick={() =>
          download(
            `${run.original.id}-charter.md`,
            charterText(run.original, {
              fr: language === "fr",
              start: run.startDate,
              local: (text) => narrative(run, text),
              generated: s.meta.generated,
              runId,
            }),
            "text/markdown",
          )
        }
      >
        <FileText size={16} />
        Generate charter from this case
      </button>
    </section>
  );
}
