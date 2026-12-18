import { useLayoutEffect, useRef, type ReactNode } from "react";
import { historyMessage, setLanguage, useLanguage } from "./locale";
import {
  ArrowLeft,
  PackageOpen,
  ShieldCheck,
  Wrench,
  LockKeyhole,
  ClipboardCheck,
  Clock3,
  Play,
  CircleAlert,
} from "lucide-react";
import {
  activityLabel,
  interval,
  capacity,
  acceptanceChecklist,
  blockers,
  contenders,
  forecast,
  money,
  workingDate,
  linkLabel,
  type RunState,
  type Task,
  type StationChange,
} from "@aspen/core";
import { lead, stationZone } from "../../../packages/world/src/office";
import { stationRoom } from "../../../packages/world/src/stations";
import { formatDate, Modal } from "./ui";
import { useControlHints } from "./ControlHints";
import "./operations.css";

export function dated(run: RunState, day: number) {
  return (
    "D" +
    day +
    " · " +
    formatDate(workingDate(run.startDate, day, run.project.workingDays), {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  );
}
export function shift(
  run: RunState,
  impact: { before: number; after: number },
) {
  const delta = impact.after - impact.before;
  return (
    "D" +
    impact.before +
    " → " +
    dated(run, impact.after) +
    " · " +
    (delta
      ? Math.abs(delta) +
        " working " +
        (Math.abs(delta) === 1 ? "day" : "days") +
        (delta > 0 ? " later" : " earlier")
      : "finish unchanged")
  );
}
export function Investigation({
  enabled,
  title,
  onClose,
  children,
  wide = false,
}: {
  enabled: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const language = useLanguage();
  const { mode } = useControlHints();
  useLayoutEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    const previous = document.activeElement;
    const target =
      mode === "controller"
        ? panel.querySelector<HTMLElement>("[data-controller-start]")
        : null;
    (target ?? panel).focus({ preventScroll: true });
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [title]);
  if (!enabled)
    return (
      <Modal title={title} wide={wide} onClose={onClose}>
        {children}
      </Modal>
    );
  return (
    <aside
      ref={ref}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      tabIndex={-1}
      className="modal investigation"
    >
      <header>
        <button aria-label="Close" className="ops-back" onClick={onClose}>
          <ArrowLeft size={17} /> Return
        </button>
        <h2>{title}</h2>
        <button
          className="text-button"
          onClick={() => setLanguage(language === "fr" ? "en" : "fr")}
        >
          {language === "fr" ? "English" : "Français"}
        </button>
      </header>
      {children}
    </aside>
  );
}

export function StationEvidence({ run, task }: { run: RunState; task: Task }) {
  const status = activityLabel(run, task);
  const plan = forecast(run);
  const projected = plan.activities[task.id];
  const zone = stationZone(stationRoom(run, task));
  const waiting = blockers(run, task);
  const others = contenders(run, task);
  const checks = acceptanceChecklist(run).filter(
    (c) =>
      run.project.events.some(
        (e) =>
          (e.evidenceTaskId ?? e.taskId) === task.id && e.criterion === c.name,
      ) ||
      (run.status === "completed" &&
        run.activities[task.id].finishDay === run.day &&
        c.name === "Required work and recovery"),
  );
  const risk = run.log.find(
    (l) =>
      l.type === "risk" &&
      run.project.events
        .find((e) => e.id === l.eventId)
        ?.options.some((o) =>
          o.risk?.effects.addTasks.some((t) => t.id === task.id),
        ),
  );
  const order =
    !!run.activities["C-receive"] &&
    ["C", "C-wait", "C-receive"].includes(task.id);
  return (
    <div className="ops-evidence">
      <strong>
        {zone && lead(zone).name + " · "}
        {status === "Complete" ? "Work complete" : status}
      </strong>
      {waiting.length > 0 && <p>Blocked by {waiting.join(", ")}.</p>}
      {task.resources.map((id) => {
        const a = interval(run, id);
        if (!a) return null;
        const pool = run.project.resources.find((r) => r.id === id)!;
        return (
          <p key={id}>
            ◐ {pool.name} · {a.reason} · {capacity(run, id)}/{pool.capacity} · D
            {a.start} ·{" "}
            {a.returnDay ? "Return D" + a.returnDay : "Return unknown"}{" "}
            {a.cover ? "✓ Qualified cover" : ""}
          </p>
        );
      })}
      {status === "Ready" && <p>Waiting for calendar advancement.</p>}
      {status === "Waiting" && (
        <p>
          {task.supplierWait
            ? "Supplier lead time. The buyer is free."
            : "Released " + dated(run, run.activities[task.id].releaseDay)}
        </p>
      )}
      {status === "Working" && (
        <p>
          {task.resources.join(", ")} assigned.{" "}
          {others.length
            ? "Competing requests from " + others.map((t) => t.name).join(", ")
            : "No competing requests."}
        </p>
      )}
      {risk && (
        <p>
          {task.id === "C-fit"
            ? "Compatibility failed"
            : historyMessage(run, risk)}{" "}
          on D{risk.day}. Rework requires {task.duration} working days and{" "}
          {money(task.costCents, run.project.currency)}.{" "}
          {risk.impact && shift(run, risk.impact)}
        </p>
      )}
      {order && (
        <p>
          Receipt {dated(run, plan.activities["C-receive"].finishDay!)}.
          Assembly needs checked parts and firmware.{" "}
          {run.pendingEventId === "supplier-delay"
            ? "Review the order responses below."
            : ""}
        </p>
      )}
      <p>
        {status === "Complete"
          ? "Completed " + dated(run, projected.finishDay!)
          : "Scheduled D" +
            projected.startDay +
            " – " +
            dated(run, projected.finishDay!)}
      </p>
      {status === "Complete" &&
        (checks.length ? (
          checks.map((c) => (
            <p key={c.name}>
              {c.status === "Met" ? "Acceptance met" : c.status} · {c.name}.{" "}
              {c.detail}
            </p>
          ))
        ) : (
          <p>
            Completion evidence · {run.activities[task.id].worked} of{" "}
            {task.duration} working days recorded. No separate acceptance check.
          </p>
        ))}
    </div>
  );
}
type BoardProps = {
  run: RunState;
  changes: StationChange[];
  onTask: (t: Task) => void;
  onReview: () => void;
  onDecision: () => void;
};
export function ChangeList({
  run,
  changes,
  onTask,
}: Pick<BoardProps, "run" | "changes" | "onTask">) {
  if (!changes.length) return null;
  return (
    <details className="ops-changes" key={run.day} open>
      <summary>
        Latest changes · D{run.day} ({changes.length})
      </summary>
      {changes.map((change, i) => {
        const task = run.project.tasks.find((t) => t.id === change.id)!;
        const risk =
          change.label === "Risk realized"
            ? run.log.find(
                (l) => l.type === "risk" && l.message === change.reason,
              )
            : undefined;
        return (
          <button key={i} onClick={() => onTask(task)}>
            <span>
              <b>
                D{change.day} · {change.label}
              </b>{" "}
              {task.name}
              <small>
                {change.reason} {risk?.impact && shift(run, risk.impact)}
              </small>
            </span>
          </button>
        );
      })}
    </details>
  );
}
export function Board({
  run,
  changes,
  onTask,
  onReview,
  onDecision,
}: BoardProps) {
  const pending = run.project.events.find((e) => e.id === run.pendingEventId);
  const receipt = run.activities["C-receive"];
  const fit = run.project.tasks.find((t) => t.id === "C-fit");
  const decision = run.log.filter(
    (l) => l.type === "decision" && l.eventId === "supplier-delay",
  )[0];
  const groups = ["Needs attention", "Working", "Blocked", "Deliverables"];
  const items = run.project.tasks.map((task) => {
    const status = activityLabel(run, task);
    const group =
      status === "Complete"
        ? 3
        : status === "Blocked"
          ? 2
          : status === "Working"
            ? 1
            : 0;
    const Icon =
      group === 3
        ? ClipboardCheck
        : group === 2
          ? LockKeyhole
          : group === 1
            ? Play
            : status === "Waiting"
              ? Clock3
              : CircleAlert;
    return { task, status, group, Icon };
  });
  return (
    <div className="task-list ops-board">
      {receipt &&
        run.activities.C.startDay !== null &&
        receipt.status !== "done" && (
          <button className="ops-order" onClick={onReview}>
            <PackageOpen />
            Outstanding order · receipt D
            {forecast(run).activities["C-receive"].finishDay}
          </button>
        )}
      {fit && (
        <button className="ops-rework" onClick={() => onTask(fit)}>
          <Wrench />
          Prototype · Rework station · {activityLabel(run, fit)}
        </button>
      )}
      {pending?.options.some((o) => o.effects.acceptanceChange) && (
        <button onClick={onDecision}>
          <ShieldCheck />
          {lead("client").name} · Approval for concessions
        </button>
      )}
      {decision && (
        <button onClick={onReview}>
          Decision recorded · {historyMessage(run, decision)}
        </button>
      )}
      <ChangeList run={run} changes={changes} onTask={onTask} />
      {groups.map((heading, i) => {
        const section = items.filter((item) => item.group === i);
        if (!section.length) return null;
        return (
          <div key={heading}>
            <h4>
              {heading} · {section.length}
            </h4>
            {section.map(({ task: t, status, Icon }) => {
              const a = run.activities[t.id];
              const deps = t.predecessors
                .map(
                  (link) =>
                    linkLabel(
                      link,
                      run.project.tasks.find((p) => p.id === link.id)?.name ??
                        link.id,
                    ) +
                    (run.activities[link.id].status === "done"
                      ? " (complete)"
                      : ""),
                )
                .join(", ");
              return (
                <button
                  key={t.id}
                  data-station={t.id}
                  data-status={status}
                  onClick={() => onTask(t)}
                >
                  <Icon aria-hidden="true" />
                  <span>
                    {t.name}
                    <span className="task-dependencies">
                      {i === 3
                        ? "Work complete · D" +
                          a.finishDay +
                          (deps ? " · " + deps : "")
                        : deps
                          ? "Depends on " + deps
                          : "No dependencies"}
                    </span>
                  </span>
                  <small>
                    {status === "Ready" || status === "Working"
                      ? a.worked + "/" + t.duration + "d"
                      : status}
                  </small>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
