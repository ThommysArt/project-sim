import { useState } from "react";
import { historyMessage } from "./locale";
import {
  capacity,
  interval,
  forecast,
  activeAllocation,
  lost,
  type Availability,
  type PlanAction,
  type RunState,
} from "@aspen/core";

export function AvailabilityPanel({
  run,
  onPlan,
  busy,
}: {
  run: RunState;
  onPlan?: (a: PlanAction) => void;
  busy?: boolean;
}) {
  const pools = run.project.resources;
  const [id, setId] = useState(pools[0]?.id);
  const [reason, setReason] = useState<Availability["reason"]>("absence");
  const [unknown, setUnknown] = useState(false);
  const pool = pools.find((r) => r.id === id);
  const projection = forecast(run);
  const { paused } = activeAllocation(run);
  const assignable = onPlan && run.status === "running";
  const productive = reason === "remote" || reason === "break";
  if (!pool) return null;
  return (
    <section className="learning">
      <h3>Resource availability</h3>
      {run.status !== "completed" && (
        <>
          <p>
            Next working day · D{run.day + 1} · Forecast D{projection.day}
          </p>
          <div className="lesson-grid">
            {pools.map((r) => {
              const a = interval(run, r.id);
              const tasks = run.project.tasks.filter(
                (t) =>
                  t.resources.includes(r.id) &&
                  run.activities[t.id].status === "active" &&
                  !paused.has(t.id),
              );
              const remaining = capacity(run, r.id);
              return (
                <div key={r.id}>
                  <strong>
                    {r.name} · {remaining}/{r.capacity}
                  </strong>
                  <span aria-hidden="true" className="seats">
                    {"●".repeat(remaining)}
                    {"○".repeat(r.capacity - remaining)}
                  </span>
                  {a?.cover
                    ? "✓ Qualified cover"
                    : a?.reason === "remote"
                      ? "⌂ Remote"
                      : a?.reason === "break"
                        ? "☕ Break · capacity unchanged"
                        : lost(a)
                          ? "⊘ Unavailable"
                          : tasks.length
                            ? "Working"
                            : "Available · idle"}
                  {tasks.map((t) => (
                    <small key={t.id}>
                      {t.name} · D{projection.activities[t.id].finishDay}
                    </small>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      )}
      {run.availability?.map((a) => (
        <p key={a.resource + a.start}>
          <b>
            {a.resource} · {a.reason} · {a.seats} · D{a.start} ·{" "}
            {a.returnDay ? "Return D" + a.returnDay : "Return unknown"}
          </b>{" "}
          {a.cover
            ? "✓ Qualified cover"
            : lost(a)
              ? a.policy === "pause"
                ? "Pause affected work"
                : "Continue active work"
              : "Capacity unchanged"}
          <br />
          {run.project.tasks
            .filter(
              (t) =>
                t.resources.includes(a.resource) &&
                (projection.activities[t.id].finishDay ?? Infinity) >=
                  a.start &&
                (projection.activities[t.id].startDay ?? 0) <
                  (a.returnDay ?? Infinity),
            )
            .map((t) => t.name)
            .join(" · ")}
          {!a.returnDay && assignable && a.start <= run.day && (
            <button
              className="secondary-button"
              disabled={busy}
              onClick={() => onPlan({ kind: "return", target: a.resource })}
            >
              Confirm return next day
            </button>
          )}
        </p>
      ))}
      {run.log
        .filter((l) => l.type === "note" && l.impact && !l.taskId)
        .map((l, i) => (
          <p key={i}>
            <span translate="no">{historyMessage(run, l)}</span> · D
            {l.impact!.before} → D{l.impact!.after}
            <br />
            {l.affectedTasks
              ?.map((id) => run.project.tasks.find((t) => t.id === id)?.name)
              .join(" · ")}
          </p>
        ))}
      {assignable && (
        <details>
          <summary>Schedule availability</summary>
          <p>
            Return day is the first day back. An unknown absence pauses the
            simulation for review after one day. Forecasts assume return at
            review. Remote work and short breaks retain capacity.
          </p>
          <form
            key={run.version}
            className="lesson-fields"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              onPlan({
                kind: "availability",
                target: pool.id,
                interval: {
                  resource: pool.id,
                  start: Number(data.get("start")),
                  returnDay: unknown ? null : Number(data.get("return")),
                  reason,
                  seats: Number(data.get("seats")),
                  cover: data.has("cover"),
                  policy: data.has("continue") ? "continue" : "pause",
                },
              });
            }}
          >
            <label>
              Resource
              <select value={pool.id} onChange={(e) => setId(e.target.value)}>
                {pools.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Reason
              <select
                value={reason}
                onChange={(e) =>
                  setReason(e.target.value as Availability["reason"])
                }
              >
                {["absence", "training", "remote", "break"].map((v) => (
                  <option value={v} key={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Affected seats
              <input
                name="seats"
                type="number"
                min={1}
                max={pool.capacity}
                required
                defaultValue={1}
              />
            </label>
            <label>
              First working day
              <input
                name="start"
                type="number"
                required
                min={run.day + 1}
                defaultValue={run.day + 1}
              />
            </label>
            <label>
              Return day
              <input
                name="return"
                type="number"
                disabled={unknown}
                required
                min={run.day + 2}
                defaultValue={run.day + 3}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={unknown}
                onChange={(e) => setUnknown(e.target.checked)}
              />{" "}
              Return unknown
            </label>
            {!productive && (
              <>
                <label>
                  <input type="checkbox" name="cover" /> Qualified cover
                  approved
                </label>
                <label>
                  <input
                    key={pool.id}
                    type="checkbox"
                    name="continue"
                    disabled={
                      !run.project.tasks.some(
                        (t) =>
                          t.autonomousAfterStart &&
                          t.resources.includes(pool.id),
                      )
                    }
                  />{" "}
                  Continue active work
                </label>
              </>
            )}
            <button disabled={busy} className="primary-button">
              Save availability
            </button>
          </form>
          {!productive && (
            <>
              <p>
                Active work may continue only for tasks explicitly marked
                independent after start.
              </p>
              <p>
                Cover replaces the affected seats immediately, with no added
                cost or onboarding time.
              </p>
            </>
          )}
        </details>
      )}
    </section>
  );
}
