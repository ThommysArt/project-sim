import { checkRelease } from "./ReleaseToast";
import { lazy, Suspense, useRef, useState, useEffect, useMemo } from "react";
import { Minus, Plus } from "lucide-react";
import {
  activityLabel,
  milestoneIds,
  type ActivityState,
  type RunState,
  type Task,
} from "@aspen/core";
import { calendar } from "./reporting";
import { useLanguage } from "./locale";
import "./schedule.css";

const NetworkDiagram = lazy(() => import("./NetworkDiagram"));

export type ChartProps = {
  run: RunState;
  projection: RunState;
  onTask: (task: Task) => void;
};

export type ChartContext = {
  tasks: Task[];
  selected: string;
  related: Set<string>;
  select: (id: string) => void;
  range: (a: ActivityState) => string;
  milestones: Set<string>;
};
export function dayRange(a: ActivityState) {
  if (a.startDay === null || a.finishDay === null) return "Unscheduled";
  return a.startDay === a.finishDay
    ? `D${a.startDay}`
    : `D${a.startDay}–D${a.finishDay}`;
}

export function ScheduleChart({
  view,
  ...props
}: ChartProps & { plan: RunState; view: "Gantt chart" | "Network diagram" }) {
  const [zoom, setZoom] = useState(100);
  const workspace = useRef<HTMLDivElement>(null);
  const gantt = view === "Gantt chart";
  const { run, plan, projection } = props;
  const [auto, setAuto] = useState(true),
    [filter, setFilter] = useState("all"),
    [selected, select] = useState(""),
    [dates, setDates] = useState(false);
  const [analysis, setAnalysis] = useState<{
    run: RunState;
    ids: Set<string>;
  }>();
  const [failed, setFailed] = useState(false);
  const fr = useLanguage() === "fr",
    t = (a: string, b: string) => (fr ? b : a);
  const days = Math.max(1, plan.day, projection.day, run.project.deadlineDays);
  const date = useMemo(() => calendar(run), [run]);
  const milestones = milestoneIds(run.original);
  const selectedTask = run.project.tasks.find((a) => a.id === selected);
  const before = selectedTask?.predecessors.map((l) => l.id) ?? [];
  const after = run.project.tasks
    .filter((a) => a.predecessors.some((l) => l.id === selected))
    .map((a) => a.id);
  const related = new Set([...before, ...after]);
  const done = run.status === "completed";
  const drivers = analysis?.run === run ? analysis.ids : undefined;
  useEffect(() => {
    if (filter !== "drivers" || done || drivers) return;
    setFailed(false);
    const worker = new Worker(new URL("./drivers.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onerror = () => {
      checkRelease();
      setFailed(true);
      worker.terminate();
    };
    worker.onmessage = (e) => {
      setAnalysis({ run, ids: new Set(e.data) });
      worker.terminate();
    };
    worker.postMessage({ ...run, seed: 0, deferredEffects: [] });
    return () => worker.terminate();
  }, [run, filter, drivers, done, projection.day]);
  const tasks = useMemo(
    () =>
      run.project.tasks.filter((a) => {
        const b = plan.activities[a.id],
          p = projection.activities[a.id];
        if (filter === "blocked") return activityLabel(run, a) === "Blocked";
        if (filter === "changed")
          return !b || b.startDay !== p.startDay || b.finishDay !== p.finishDay;
        if (filter === "drivers")
          return done ? p.finishDay === run.day : drivers?.has(a.id);
        if (filter === "links") return a.id === selected || related.has(a.id);
        return true;
      }),
    [run, plan, projection, filter, selected, drivers],
  );
  const context = {
    tasks,
    selected,
    related,
    select: (id: string) => {
      if (filter !== "links") select(id);
      if (
        !gantt &&
        zoom < 60 &&
        document.activeElement?.matches(":focus-visible")
      ) {
        manual(100);
        const node = document.activeElement;
        requestAnimationFrame(() =>
          node.scrollIntoView({ block: "nearest", inline: "center" }),
        );
      }
    },
    milestones,
    range: (a: ActivityState) =>
      dates && a.startDay != null && a.finishDay != null
        ? date(a.startDay) + " – " + date(a.finishDay)
        : dayRange(a),
  };
  function fit() {
    const area = workspace.current;
    if (!area) return;
    const map = area.querySelector<HTMLElement>(".network-map");
    const name = area.querySelector<HTMLElement>(".gantt-head strong");
    if (gantt && name)
      setZoom(
        Math.min(
          180,
          Math.max(
            1,
            Math.floor(
              (100 * (area.clientWidth - name.offsetWidth - 2)) /
                Math.min(days * 42, 1800),
            ),
          ),
        ),
      );
    if (!gantt && map)
      setZoom(
        Math.max(
          0.1,
          Math.floor(
            1000 *
              Math.min(
                1,
                (area.clientWidth - 4) / map.offsetWidth,
                (window.innerHeight * 0.55) / map.offsetHeight,
              ),
          ) / 10,
        ),
      );
  }
  useEffect(() => {
    const area = workspace.current;
    if (!auto || !area) return;
    const observer = new ResizeObserver(fit);
    observer.observe(area);
    const child = new MutationObserver(fit);
    child.observe(area, { childList: true });
    fit();
    return () => {
      observer.disconnect();
      child.disconnect();
    };
  }, [auto, tasks, gantt, days]);
  function manual(n: number) {
    setAuto(false);
    setZoom(n);
  }

  return (
    <section className="schedule" aria-label={view}>
      <div className="chart-options" translate="no">
        <b>
          {t("Status", "Situation")} D{run.day} · {date(run.day)} /{" "}
          {t("Deadline", "Échéance")} D{run.project.deadlineDays} ·{" "}
          {date(run.project.deadlineDays)}
        </b>
        <label>
          {t("Show", "Afficher")}{" "}
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">
              {t("All activities", "Toutes les activités")}
            </option>
            <option value="blocked">{t("Blocked", "Bloquées")}</option>
            <option value="changed">
              {t("Changed dates", "Dates modifiées")}
            </option>
            <option value="drivers">
              {done
                ? t("Finishing work", "Dernières activités")
                : t("Finish drivers", "Activités déterminantes")}
            </option>
            <option value="links" disabled={!selected}>
              {t("Direct links", "Liens directs")}
            </option>
          </select>
        </label>
        <label>
          {t("Trace", "Suivre")}{" "}
          <select
            value={selected}
            onChange={(e) => {
              select(e.target.value);
              if (!e.target.value) setFilter("all");
            }}
          >
            <option value="">—</option>
            {run.project.tasks.map((a) => (
              <option key={a.id} value={a.id}>
                {a.id} · {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={dates}
            onChange={(e) => setDates(e.target.checked)}
          />{" "}
          {t("Calendar dates", "Dates civiles")}
        </label>
        {milestones.size > 0 && <span>◆ {t("Milestone", "Jalon")}</span>}
        {selectedTask && (
          <div>
            {t("Predecessors", "Prédécesseurs")} {before.join(", ") || "—"} →{" "}
            <b>{selected}</b> → {t("Successors", "Successeurs")}{" "}
            {after.join(", ") || "—"}
          </div>
        )}
      </div>
      {filter === "drivers" && (
        <p role="status" translate="no">
          {done
            ? t(
                "Activities that finished on the final day.",
                "Activités terminées le dernier jour.",
              )
            : failed
              ? t(
                  "Sensitivity analysis unavailable.",
                  "Analyse de sensibilité indisponible.",
                )
              : !drivers
                ? t("Testing delays…", "Calcul des retards…")
                : t(
                    "Adding one working day to each listed activity separately delays the forecast finish with current resource capacity, availability and dependencies. This tests sensitivity, not float. Future decisions are excluded.",
                    "Ajouter un jour ouvré à chacune de ces activités séparément retarde la fin prévue avec les capacités, disponibilités et dépendances actuelles. Test de sensibilité sans calcul de marge ni décisions futures.",
                  )}
        </p>
      )}
      <div className="schedule-key">
        {gantt && (
          <small translate="no">
            {t(
              "Dashed = status · double = deadline",
              "Tirets = situation · double = échéance",
            )}
          </small>
        )}
        <strong>
          {props.run.status === "completed" ? "Actual" : "Forecast"} · Working
          days
        </strong>
        {gantt && <span className="baseline-key">Baseline</span>}
        <span className="waiting">Pending</span>
        <span className="active">In progress</span>
        <span className="done">Complete</span>
        <div>
          <button
            onClick={() => {
              setAuto(true);
              fit();
            }}
          >
            {gantt ? "Fit width" : "Fit diagram"}
          </button>
          <button
            aria-label="Zoom out"
            disabled={zoom <= 0.1}
            onClick={() => manual(Math.max(0.1, Math.round(zoom * 8) / 10))}
          >
            <Minus size={16} />
          </button>
          <button aria-label="Reset zoom" onClick={() => manual(100)}>
            {zoom}%
          </button>
          <button
            aria-label="Zoom in"
            disabled={zoom >= 180}
            onClick={() => manual(Math.min(180, zoom + 20))}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      <div
        className="schedule-scroll"
        ref={workspace}
        tabIndex={0}
        role="region"
        aria-label={view + " workspace"}
      >
        {!tasks.length ? (
          <p>{t("No matching activities", "Aucune activité correspondante")}</p>
        ) : gantt ? (
          <Gantt
            {...props}
            {...context}
            dates={dates}
            date={date}
            zoom={zoom}
          />
        ) : (
          <Suspense fallback={<p>Drawing dependencies…</p>}>
            <NetworkDiagram {...props} {...context} zoom={zoom} />
          </Suspense>
        )}
      </div>
      {!gantt && (
        <p>
          Arrows point from predecessor to successor. Unmarked links are
          finish-to-start. S means start, F means finish, and +/− days indicate
          lag or lead.
        </p>
      )}
    </section>
  );
}

function Gantt({
  run,
  plan,
  projection,
  onTask,
  zoom,
  tasks,
  select,
  selected,
  related,
  range,
  milestones,
  date,
  dates,
}: ChartProps &
  ChartContext & {
    plan: RunState;
    zoom: number;
    date: (d: number) => string;
    dates: boolean;
  }) {
  const days = Math.max(
    1,
    plan.day,
    projection.day,
    run.day,
    run.project.deadlineDays,
  );
  // Bound the tick count even for long imported schedules.
  const dayWidth = (Math.min(42, 1800 / days) * zoom) / 100;
  const step = Math.ceil((dates ? 100 : days > 999 ? 52 : 36) / dayWidth);
  const position = (a: ActivityState) => ({
    left: ((a.startDay! - 1) / days) * 100 + "%",
    width: ((a.finishDay! - a.startDay! + 1) / days) * 100 + "%",
  });
  const ticks = Math.ceil(days / step);
  return (
    <div
      className="gantt-grid"
      style={{ minWidth: `calc(var(--name) + ${days * dayWidth}px)` }}
    >
      <div className="gantt-head">
        <strong>
          Activity · {run.day ? "Day " + run.day : "Before start"}
        </strong>
        <div>
          {Array.from({ length: ticks }, (_, i) => (
            <span key={i} style={{ left: ((i * step) / days) * 100 + "%" }}>
              {dates ? date(i * step + 1) : "D" + (i * step + 1)}
            </span>
          ))}
        </div>
      </div>
      {tasks.map((task) => {
        const a = projection.activities[task.id],
          b = plan.activities[task.id];
        const status = activityLabel(run, task);
        const detail = `${task.name} · ${status} · ${range(a)} · ${b ? "Baseline " + dayRange(b) : "Added by decision"}`;
        return (
          <button
            key={task.id}
            className={
              selected === task.id
                ? "traced"
                : related.has(task.id)
                  ? "related"
                  : ""
            }
            onFocus={() => select(task.id)}
            title={detail}
            aria-label={detail}
            onClick={() => onTask(task)}
          >
            <span className="gantt-name">
              <strong>
                {milestones.has(task.id) ? "◆ " : ""}
                {task.name}
              </strong>
              <small>
                {range(a)} · {status}
              </small>
            </span>
            <span
              className="gantt-track"
              style={{ backgroundSize: (step / days) * 100 + "% 100%" }}
            >
              {b?.startDay != null && b.finishDay !== null && (
                <i className="baseline-key" style={position(b)} />
              )}
              {a.startDay !== null && a.finishDay !== null && (
                <i
                  className={run.activities[task.id].status}
                  style={position(a)}
                />
              )}
              <span
                className="gantt-deadline"
                style={{ left: (run.project.deadlineDays / days) * 100 + "%" }}
              />
              {run.day > 0 && (
                <span
                  className="gantt-now"
                  style={{ left: (run.day / days) * 100 + "%" }}
                />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
