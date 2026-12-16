import {
  validateCase,
  type Effects,
  type Task,
  type ProjectCase,
  type RunState,
} from "./model";

export function seededValue(seed: number, key: string) {
  let h = seed >>> 0;
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
export function createRun(
  value: ProjectCase,
  startDate: string,
  seed = 42,
): RunState {
  const project = validateCase(value);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
    !Number.isFinite(Date.parse(startDate + "T12:00:00Z")) ||
    new Date(startDate + "T12:00:00Z").toISOString().slice(0, 10) !== startDate
  )
    throw new Error("Choose a valid project start date.");
  if (!Number.isSafeInteger(seed)) throw new Error("Seed must be an integer.");
  return {
    project: structuredClone(project),
    original: structuredClone(project),
    seed,
    startDate,
    day: 0,
    version: 0,
    activities: Object.fromEntries(
      project.tasks.map((t) => [
        t.id,
        {
          id: t.id,
          worked: 0,
          status: "waiting",
          startDay: null,
          finishDay: null,
          releaseDay: t.notBeforeDate
            ? Math.max(
                1,
                workingDayIndex(
                  startDate,
                  t.notBeforeDate,
                  project.workingDays,
                ) +
                  (project.workingDays.includes(
                    new Date(t.notBeforeDate + "T12:00:00Z").getUTCDay(),
                  )
                    ? 0
                    : 1),
              )
            : 1,
          spentCents: 0,
          blockedDays: 0,
        },
      ]),
    ),
    decisions: {},
    pendingEventId: null,
    spentCents: 0,
    escapedDefects: 0,
    status: "running",
    log: [],
    snapshots: [{ day: 0, spentCents: 0, completed: 0 }],
    deferredEffects: [],
  };
}
export function dependenciesMet(
  run: RunState,
  task: Task,
  day = run.day + 1,
) {
  return task.predecessors.every((link) => {
    const activity = run.activities[link.id];
    if (!activity || activity.startDay === null) return false;
    const pred = run.project.tasks.find((t) => t.id === link.id);
    if (!pred) return false;
    const start = activity.startDay;
    const finish =
      activity.status === "done" && activity.finishDay !== null
        ? activity.finishDay
        : start + pred.duration - 1;
    const lag = link.lagDays;
    let earliest: number;
    switch (link.type) {
      case "SS":
        earliest = start + lag;
        break;
      case "FF":
        earliest = finish + lag - task.duration + 1;
        break;
      case "SF":
        earliest = start + lag - task.duration + 1;
        break;
      default:
        earliest = finish + 1 + lag;
    }
    return day >= earliest;
  });
}

export function advanceRun(
  input: RunState,
  targetDay: number,
  options: { ignoreEvents?: boolean } = {},
): RunState {
  if (
    !Number.isInteger(targetDay) ||
    targetDay < input.day ||
    targetDay > 10000
  )
    throw new Error("Invalid target working day.");
  const run = structuredClone(input);
  if (run.status === "completed" || run.pendingEventId) return run;
  let progressed = false;
  while (run.day < targetDay && run.status !== "completed") {
    const ready = run.project.tasks.filter(
      (t) =>
        run.activities[t.id].status === "waiting" &&
        run.activities[t.id].releaseDay <= run.day + 1 &&
        dependenciesMet(run, t),
    );
    const due = run.deferredEffects.filter((e) =>
      ready.some((t) => t.id === e.taskId),
    );
    for (const effect of due) {
      applyEffects(run, effect.effects);
      run.log.push({
        day: run.day,
        type: "risk",
        message: effect.message,
        eventId: effect.eventId,
      });
    }
    if (due.length) validateCase({ ...run.project, events: [] });
    run.deferredEffects = run.deferredEffects.filter((e) => !due.includes(e));
    if (!options.ignoreEvents) {
      const event = run.project.events.find(
        (e) => !run.decisions[e.id] && ready.some((t) => t.id === e.taskId),
      );
      if (event) {
        run.pendingEventId = event.id;
        run.status = "decision";
        run.log.push({
          day: run.day,
          type: "event",
          message: event.title,
          eventId: event.id,
        });
        progressed = true;
        break;
      }
    }
    const day = run.day + 1;
    const usage: Record<string, number> = {};
    for (const task of run.project.tasks)
      if (run.activities[task.id].status === "active")
        for (const r of task.resources) usage[r] = (usage[r] || 0) + 1;
    // Typed links can make a task start on the same day its predecessor does
    // (SS/FF/SF and leads), so activation repeats until no task can start.
    const blockedToday = new Set<string>();
    let activated = true;
    while (activated) {
      activated = false;
      for (const task of run.project.tasks) {
        const activity = run.activities[task.id];
        if (
          activity.status !== "waiting" ||
          activity.releaseDay > day ||
          !dependenciesMet(run, task, day)
        )
          continue;
        if (
          task.resources.some(
            (id) =>
              (usage[id] || 0) >=
              (run.project.resources.find((r) => r.id === id)?.capacity || 1),
          )
        ) {
          blockedToday.add(task.id);
          continue;
        }
        activity.status = "active";
        activity.startDay = day;
        for (const r of task.resources) usage[r] = (usage[r] || 0) + 1;
        activated = true;
        run.log.push({
          day,
          type: "start",
          message: `${task.name} started.`,
          taskId: task.id,
        });
      }
    }
    for (const id of blockedToday) run.activities[id].blockedDays++;
    for (const task of run.project.tasks) {
      const activity = run.activities[task.id];
      if (activity.status !== "active") continue;
      activity.worked++;
      const spent = Math.floor(
        (activity.worked * task.costCents) / task.duration,
      );
      run.spentCents += spent - activity.spentCents;
      activity.spentCents = spent;
      if (activity.worked >= task.duration) {
        activity.status = "done";
        activity.finishDay = day;
        run.log.push({
          day,
          type: "complete",
          message: `${task.name} completed.`,
          taskId: task.id,
        });
      }
    }
    run.day = day;
    progressed = true;
    const completed = Object.values(run.activities).filter(
      (t) => t.status === "done",
    ).length;
    run.snapshots.push({ day, spentCents: run.spentCents, completed });
    if (completed === run.project.tasks.length) run.status = "completed";
    if (run.day >= 10000 && run.status !== "completed")
      throw new Error("Schedule cannot complete within the supported horizon.");
  }
  if (progressed) run.version++;
  return run;
}
function applyEffects(run: RunState, effects: Effects) {
  for (const task of effects.addTasks) {
    if (run.activities[task.id]) throw new Error("Activity already exists.");
    run.project.tasks.push(structuredClone(task));
    run.activities[task.id] = {
      id: task.id,
      worked: 0,
      status: "waiting",
      startDay: null,
      finishDay: null,
      releaseDay: run.day + 1,
      spentCents: 0,
      blockedDays: 0,
    };
  }
  for (const change of effects.taskChanges) {
    const task = run.project.tasks.find((t) => t.id === change.taskId);
    if (!task) throw new Error("Decision activity not found.");
    const activity = run.activities[task.id];
    if (activity.worked > 0)
      throw new Error("A decision cannot rewrite completed work.");
    task.duration += change.durationDelta;
    task.costCents += change.costDeltaCents;
    activity.releaseDay = Math.max(
      activity.releaseDay,
      run.day + 1 + change.waitDays,
    );
    if (change.predecessors) task.predecessors = [...change.predecessors];
  }
  run.spentCents += effects.immediateCostCents;
  run.escapedDefects += effects.escapedDefects;
  if (effects.note)
    run.log.push({ day: run.day, type: "note", message: effects.note });
}
export function chooseDecision(
  input: RunState,
  eventId: string,
  optionId: string,
): RunState {
  if (input.pendingEventId !== eventId)
    throw new Error("This decision is not currently pending.");
  const run = structuredClone(input);
  const event = run.project.events.find((e) => e.id === eventId);
  const option = event?.options.find((o) => o.id === optionId);
  if (!event || !option) throw new Error("Unknown decision.");
  applyEffects(run, option.effects);
  run.log.push({
    day: run.day,
    type: "decision",
    message: option.title,
    eventId,
    optionId,
    costCents: option.effects.immediateCostCents,
  });
  if (option.risk && seededValue(run.seed, eventId) < option.risk.probability) {
    if (option.risk.atTaskId)
      run.deferredEffects.push({
        taskId: option.risk.atTaskId,
        effects: option.risk.effects,
        message: option.risk.description,
        eventId,
      });
    else {
      applyEffects(run, option.risk.effects);
      run.log.push({
        day: run.day,
        type: "risk",
        message: option.risk.description,
        eventId,
      });
    }
  }
  validateCase({ ...run.project, events: [] });
  run.decisions[eventId] = optionId;
  run.pendingEventId = null;
  run.status = "running";
  // A direct payment happens on the current project day, before more work.
  // Keep the report's cumulative-cost point consistent with the run balance.
  run.snapshots[run.snapshots.length - 1].spentCents = run.spentCents;
  run.version++;
  return run;
}
export function baseline(
  project: ProjectCase,
  startDate = project.plannedStartDate || "2026-01-05",
) {
  return advanceRun(createRun({ ...project, events: [] }, startDate), 10000, {
    ignoreEvents: true,
  });
}
export function forecast(run: RunState) {
  const copy = {
    ...structuredClone(run),
    pendingEventId: null,
    status: "running" as const,
  };
  return advanceRun(copy, 10000, { ignoreEvents: true });
}
export function workingDate(
  startDate: string,
  index: number,
  weekdays: number[] = [1, 2, 3, 4, 5],
) {
  const date = new Date(startDate + "T12:00:00Z");
  let count = 0;
  while (true) {
    if (weekdays.includes(date.getUTCDay())) {
      if (count === Math.max(0, index - 1))
        return date.toISOString().slice(0, 10);
      count++;
    }
    date.setUTCDate(date.getUTCDate() + 1);
  }
}
export function workingDayIndex(
  startDate: string,
  date: string,
  weekdays: number[],
) {
  let count = 0;
  const cursor = new Date(startDate + "T12:00:00Z");
  const end = new Date(date + "T12:00:00Z");
  while (cursor <= end) {
    if (weekdays.includes(cursor.getUTCDay())) count++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}
export function money(cents: number, currency = "EUR") {
  return new Intl.NumberFormat(currency === "EUR" ? "fr-FR" : undefined, {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
export function report(run: RunState) {
  const plan = baseline(run.original, run.startDate);
  const projected = run.status === "completed" ? run : forecast(run);
  return {
    baselineDays: plan.day,
    forecastDays: projected.day,
    slippage: projected.day - plan.day,
    budgetVarianceCents: projected.spentCents - run.project.budgetCents,
    forecastCents: projected.spentCents,
    bottlenecks: run.project.tasks
      .filter((t) => run.activities[t.id].blockedDays > 0)
      .map((t) => ({ task: t.name, days: run.activities[t.id].blockedDays })),
    escapedDefects: run.escapedDefects,
    decisions: Object.keys(run.decisions).length,
  };
}
