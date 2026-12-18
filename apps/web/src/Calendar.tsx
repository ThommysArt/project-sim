import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Flag,
  Check,
  Clock,
  AlertTriangle,
} from "lucide-react";
import {
  baseline,
  forecast,
  workingDate,
  workingDayIndex,
  money,
  type RunState,
} from "@aspen/core";
import { formatDate, projectArt } from "./ui";

export function Calendar({
  run,
  busy,
  onAdvance,
  changeSummary,
  onChanges,
  onBriefing,
}: {
  run: RunState;
  busy: boolean;
  changeSummary?: string;
  onChanges?: () => void;
  onBriefing?: () => void;
  onAdvance: (target: number) => void;
}) {
  const current = workingDate(
      run.startDate,
      Math.max(1, run.day),
      run.project.workingDays,
    ),
    [selected, setSelected] = useState(current),
    [month, setMonth] = useState(current.slice(0, 7)),
    [stop, setStop] = useState<"day" | "week" | "event" | "selected">("event");
  useEffect(() => {
    const date = workingDate(
      run.startDate,
      Math.max(1, run.day),
      run.project.workingDays,
    );
    setSelected(date);
    setMonth(date.slice(0, 7));
  }, [run.day, run.startDate]);
  const plan = useMemo(
    () => baseline(run.original, run.startDate),
    [run.original, run.startDate],
  );
  const projection = useMemo(() => forecast(run), [run]);
  const deadline = workingDate(
    run.startDate,
    run.project.deadlineDays,
    run.project.workingDays,
  );
  const date = new Date(month + "-01T12:00:00Z"),
    year = date.getUTCFullYear(),
    m = date.getUTCMonth();
  const mondayOffset = (date.getUTCDay() + 6) % 7;
  const first = new Date(date);
  first.setUTCDate(1 - mondayOffset);
  const dates = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(first);
    d.setUTCDate(first.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
  const changeMonth = (amount: number) => {
    const d = new Date(date);
    d.setUTCMonth(d.getUTCMonth() + amount);
    setMonth(d.toISOString().slice(0, 7));
  };
  const chosenIndex = workingDayIndex(
    run.startDate,
    selected,
    run.project.workingDays,
  );
  const activities = run.project.tasks.filter((t) => {
    const state = projection.activities[t.id];
    return (
      state?.startDay !== null &&
      state?.finishDay !== null &&
      chosenIndex >= state.startDay! &&
      chosenIndex <= state.finishDay! &&
      run.project.workingDays.includes(
        new Date(selected + "T12:00:00Z").getUTCDay(),
      )
    );
  });
  const target =
    stop === "day"
      ? run.day + 1
      : stop === "week"
        ? run.day + 5
        : stop === "selected"
          ? Math.max(run.day + 1, chosenIndex)
          : 10000;
  return (
    <section className="career-calendar">
      <div className="calendar-toolbar">
        <div className="month-switch">
          <button onClick={() => changeMonth(-1)} aria-label="Previous month">
            <ChevronLeft />
          </button>
          <h2>
            {formatDate(month + "-01", { month: "long", year: "numeric" })}
          </h2>
          <button onClick={() => changeMonth(1)} aria-label="Next month">
            <ChevronRight />
          </button>
        </div>
        <button
          className="text-button"
          onClick={() => {
            setMonth(current.slice(0, 7));
            setSelected(current);
          }}
        >
          Current project day
        </button>
        <div className="calendar-month-strip">
          {Array.from({ length: 5 }, (_, i) => {
            const d = new Date(date);
            d.setUTCMonth(m + i - 2);
            const value = d.toISOString().slice(0, 7);
            return (
              <button
                key={value}
                className={value === month ? "selected" : ""}
                onClick={() => setMonth(value)}
              >
                {d.toLocaleDateString(
                  document.documentElement.lang === "fr" ? "fr-FR" : "en-GB",
                  {
                    month: "short",
                    timeZone: "UTC",
                  },
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="calendar-layout">
        <aside className="calendar-details">
          <p className="eyebrow">
            {formatDate(selected, { weekday: "long" }).toUpperCase()}
          </p>
          <h3>{formatDate(selected, { day: "numeric", month: "long" })}</h3>
          <p className="calendar-year">{selected.slice(0, 4)}</p>
          <div className="calendar-emblem">
            <img src={projectArt(run.project.id)} alt="" />
          </div>
          <h4>{run.project.title}</h4>
          <span className="sector">{run.project.sector}</span>
          <div className="calendar-detail-divider" />
          <p className="calendar-current-label">
            {run.status === "completed"
              ? "Project completed"
              : run.pendingEventId
                ? "A decision needs you"
                : "Project time is paused"}
          </p>
          <strong className="days-remaining">
            {run.status === "completed"
              ? run.day
              : Math.max(0, run.project.deadlineDays - run.day)}
            <span>
              {run.status === "completed"
                ? "working days elapsed"
                : "working days remaining"}
            </span>
          </strong>
          {onChanges && (
            <button className="text-button" onClick={onChanges}>
              Latest changes · D{run.day}
              <small className="ops-brief-summary" role="status">
                {changeSummary}
              </small>
            </button>
          )}
          {onBriefing && (
            <button className="text-button" onClick={onBriefing}>
              Supplier briefing &middot; D{run.day}
            </button>
          )}
          <div className="selected-day-activities">
            <h5>
              {selected === deadline
                ? "Deadline"
                : activities.length
                  ? "Scheduled activity"
                  : "Selected day"}
            </h5>
            {activities.length ? (
              activities.map((t) => (
                <div key={t.id}>
                  <span
                    className={`small-dot ${run.activities[t.id].status}`}
                  />
                  {t.name}
                </div>
              ))
            ) : (
              <p>
                {selected < run.startDate
                  ? "The project has not started."
                  : run.project.workingDays.includes(
                        new Date(selected + "T12:00:00Z").getUTCDay(),
                      )
                    ? "No activity scheduled."
                    : "Non-working day."}
              </p>
            )}
          </div>
        </aside>
        <div className="calendar-grid-wrap">
          <div className="calendar-weekdays">
            {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="calendar-grid">
            {dates.map((value) => {
              const n = workingDayIndex(
                run.startDate,
                value,
                run.project.workingDays,
              );
              const working = run.project.workingDays.includes(
                new Date(value + "T12:00:00Z").getUTCDay(),
              );
              const tasks = working
                ? run.project.tasks.filter((t) => {
                    const a = projection.activities[t.id];
                    return a?.startDay === n && value >= run.startDate;
                  })
                : [];
              const actualCompleted = run.project.tasks.filter(
                (t) =>
                  working &&
                  run.activities[t.id]?.finishDay === n &&
                  value >= run.startDate,
              );
              return (
                <button
                  key={value}
                  aria-label={formatDate(value)}
                  onClick={() => setSelected(value)}
                  className={`calendar-cell ${value.slice(0, 7) !== month ? "outside" : ""} ${!working ? "weekend" : ""} ${selected === value ? "selected" : ""} ${value === current ? "current" : ""} ${value === deadline ? "deadline" : ""} ${value < current && value >= run.startDate ? "past" : ""}`}
                >
                  <span className="cell-number">{Number(value.slice(-2))}</span>
                  {value === current && (
                    <span className="cell-tag">CURRENT</span>
                  )}
                  {value === deadline && (
                    <span className="cell-event deadline-event">
                      <Flag size={15} />
                      Deadline
                    </span>
                  )}
                  {tasks.slice(0, 2).map((t) => (
                    <span
                      key={t.id}
                      className={`cell-event ${run.activities[t.id].status === "done" ? "done" : ""}`}
                    >
                      {run.activities[t.id].status === "done" ? (
                        <Check size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      <span>{t.name}</span>
                    </span>
                  ))}
                  {actualCompleted.length > 0 && tasks.length === 0 && (
                    <span className="cell-completion">
                      <Check size={14} />
                      {actualCompleted.length} complete
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="calendar-legend">
            <span>
              <i className="legend-line" />
              Current day
            </span>
            <span>
              <i className="legend-dot" />
              Activity starts
            </span>
            <span>
              <Flag size={13} />
              Deadline
            </span>
            <span>
              {run.status === "completed"
                ? "Actual duration includes the final working day."
                : "Forecast uses decisions already taken."}
            </span>
          </div>
        </div>
      </div>
      <footer className="calendar-footer">
        <div className="calendar-mini-stats">
          <span>
            SPENT <b>{money(run.spentCents, run.project.currency)}</b>
          </span>
          <span>
            BASELINE <b>{plan.day} days</b>
          </span>
          <span>
            {run.status === "completed" ? "ACTUAL" : "FORECAST"}{" "}
            <b>{projection.day} working days</b>
          </span>
        </div>
        <label className="advance-select">
          <span>Continue until</span>
          <select
            value={stop}
            onChange={(e) => setStop(e.target.value as typeof stop)}
          >
            <option value="event">Next decision or completion</option>
            <option value="day">Next working day</option>
            <option value="week">Five working days</option>
            <option value="selected">Selected date</option>
          </select>
        </label>
        <button
          className="continue-button"
          data-controller-start=""
          disabled={
            busy ||
            run.status === "completed" ||
            !!run.pendingEventId ||
            (stop === "selected" && chosenIndex <= run.day)
          }
          onClick={() => onAdvance(target)}
        >
          {busy
            ? "Advancing…"
            : run.status === "completed"
              ? "Completed"
              : run.pendingEventId
                ? "Decision pending"
                : "Continue"}
          <Play size={18} fill="currentColor" />
        </button>
      </footer>
      {run.pendingEventId && (
        <div className="calendar-decision-notice">
          <AlertTriangle size={16} />
          Resolve the pending event before continuing.
        </div>
      )}
    </section>
  );
}
