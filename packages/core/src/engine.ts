import {
  availabilitySchema,
  currencyScale,
  followUpSchema,
  type FollowUp,
  type Availability,
  validateCase,
  type Effects,
  type Task,
  type MoneyUnit,
  type ProjectCase,
  type RunState,
} from "./model";
import {
  activeAllocation,
  capacity,
  reviewDue,
  lost,
  earliestFinish,
} from "./availability";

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
  availability: Availability[] = [],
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
    ...(availability.length
      ? { availability: structuredClone(availability) }
      : {}),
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
  paused?: ReadonlySet<string>,
) {
  return task.predecessors.every((link) => {
    const activity = run.activities[link.id];
    if (!activity || activity.startDay === null) return false;
    const pred = run.project.tasks.find((t) => t.id === link.id);
    if (!pred) return false;
    const start = activity.startDay;
    if (!paused && run.availability?.length && activity.status === "active")
      paused = activeAllocation(run).paused;
    const finish = earliestFinish(run, pred, run.day + 1, paused);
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

// SS, FF, SF and leads can unlock further decisions within one dispatch.
// Stage starts so that a gate can pause the entire day before any work is logged.
function dispatch(run: RunState, day: number, gates: Set<string>) {
  const { usage, paused } = activeAllocation(run, day);
  const eligible = new Set<string>();
  const blockedToday = new Set<string>();
  const starts: Task[] = [];
  const order = run.priorityId
    ? [...run.project.tasks].sort(
        (a, b) =>
          Number(b.id === run.priorityId) - Number(a.id === run.priorityId),
      )
    : run.project.tasks;
  const staged = { ...run };
  let activated = true;
  while (activated) {
    activated = false;
    for (const task of order) {
      const activity = staged.activities[task.id];
      if (
        activity.status !== "waiting" ||
        activity.releaseDay > day ||
        eligible.has(task.id) ||
        !dependenciesMet(staged, task, day, paused)
      )
        continue;
      eligible.add(task.id);
      // A response may postpone this start. Do not unlock its successors yet.
      if (gates.has(task.id)) continue;
      if (
        task.resources.some((id) => (usage[id] ?? 0) >= capacity(run, id, day))
      ) {
        blockedToday.add(task.id);
        continue;
      }
      if (!starts.length) staged.activities = { ...run.activities };
      starts.push(task);
      staged.activities[task.id] = {
        ...activity,
        status: "active",
        startDay: day,
      };
      for (const id of task.resources) usage[id] = (usage[id] ?? 0) + 1;
      activated = true;
    }
  }
  return { eligible, starts, blockedToday, usage, paused };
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
  const gates = new Set(
    options.ignoreEvents
      ? []
      : run.project.events
          .filter((e) => !run.decisions[e.id])
          .map((e) => e.taskId),
  );
  let progressed = false;
  while (run.day < targetDay && run.status !== "completed") {
    if (reviewDue(run)) break;
    const day = run.day + 1;
    const { eligible, starts, blockedToday, usage, paused } = dispatch(
      run,
      day,
      gates,
    );
    if (!options.ignoreEvents) {
      for (const event of run.project.events) {
        const selected = run.decisions[event.id];
        if (!selected || run.observedRisks?.includes(event.id)) continue;
        const gate = event.options.find((o) => o.id === selected)?.risk
          ?.atTaskId;
        if (gate && eligible.has(gate)) {
          (run.observedRisks ??= []).push(event.id);
        }
      }
    }
    const due = run.deferredEffects.filter((e) => eligible.has(e.taskId));
    for (const effect of due) {
      const before = forecast(run);
      applyEffects(run, effect.effects);
      validateCase({ ...run.project, events: [] });
      run.log.push({
        day: run.day,
        type: "risk",
        message: effect.message,
        impact: impact(before, run),
        eventId: effect.eventId,
      });
    }

    if (due.length) {
      run.deferredEffects = run.deferredEffects.filter((e) => !due.includes(e));
      run.snapshots[run.snapshots.length - 1].spentCents = run.spentCents;
      // Rework can change today's dependencies. Dispatch again before committing.
      continue;
    }
    if (!options.ignoreEvents) {
      const event = run.project.events.find(
        (e) => !run.decisions[e.id] && eligible.has(e.taskId),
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
    for (const task of starts) {
      if (run.priorityId === task.id) delete run.priorityId;
      const activity = run.activities[task.id];
      activity.status = "active";
      activity.startDay = day;
      run.log.push({
        day,
        type: "start",
        message: `${task.name} started.`,
        taskId: task.id,
      });
    }
    for (const id of blockedToday) {
      run.activities[id].blockedDays++;
      if (!options.ignoreEvents) recordWait(run, id, day, usage);
    }
    run.spentCents += run.project.overheadCents ?? 0;
    for (const task of run.project.tasks) {
      const activity = run.activities[task.id];
      if (activity.status !== "active") continue;
      if (paused.has(task.id)) {
        activity.blockedDays++;
        (activity.pausedDays ??= []).push(day);
        continue;
      }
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
// Compare the same snapshot with only the constrained resource released.
// Forecast runs never collect waits or sample future decisions.
function recordWait(
  run: RunState,
  id: string,
  day: number,
  usage: Record<string, number>,
) {
  const task = run.project.tasks.find((t) => t.id === id)!;
  const waits = (run.activities[id].waits ??= []);
  for (const resource of task.resources) {
    if ((usage[resource] ?? 0) < capacity(run, resource, day)) continue;
    const holders = run.project.tasks
      .filter(
        (t) =>
          t.resources.includes(resource) &&
          run.activities[t.id].status === "active",
      )
      .map((t) => t.id);
    const previous = waits.find(
      (w) =>
        w.start + w.days === day &&
        w.resource === resource &&
        w.holders.join("\0") === holders.join("\0"),
    );
    if (previous) {
      previous.days++;
      continue;
    }
    const wait = {
      resource,
      holders,
      start: day,
      days: 1,
      competing: holders.some((h) => run.activities[h].startDay === day),
    };
    if (run.project.tasks.length <= 80) {
      const alternate = structuredClone(run);
      alternate.project.tasks.find((t) => t.id === id)!.resources =
        task.resources.filter((r) => r !== resource);
      const finish = forecast(run).day;
      // Rewind only today's dispatch, before any work or cost accrued.
      let priorityGain: number | undefined;
      if (wait.competing) {
        const preferred = structuredClone(run);
        for (const state of Object.values(preferred.activities)) {
          if (state.startDay === day) {
            state.startDay = null;
            state.status = "waiting";
          }
        }
        preferred.priorityId = id;
        priorityGain = finish - forecast(preferred).day;
      }
      waits.push({
        ...wait,
        finishGain: finish - forecast(alternate).day,
        ...(priorityGain !== undefined ? { priorityGain } : {}),
      });
    } else waits.push(wait);
  }
}
function impact(before: RunState, run: RunState) {
  const after = forecast(run);
  return {
    before: before.day,
    after: after.day,
    cost: after.spentCents - before.spentCents,
  };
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
      releaseDay: Math.max(
        run.day + 1,
        task.notBeforeDate
          ? workingDayIndex(
              run.startDate,
              task.notBeforeDate,
              run.project.workingDays,
            ) +
              (run.project.workingDays.includes(
                new Date(task.notBeforeDate + "T12:00:00Z").getUTCDay(),
              )
                ? 0
                : 1)
          : 1,
      ),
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
    run.log.push({
      day: run.day,
      type: "note",
      messageId: "effect.note",
      message: effects.note,
    });
}
// Preview only committed effects. Never draw or reveal a seeded outcome.
export function previewDecision(input: RunState, optionId: string) {
  const event = input.project.events.find((e) => e.id === input.pendingEventId);
  const option = event?.options.find((o) => o.id === optionId);
  if (!option) throw new Error("No matching pending response.");
  const copy = structuredClone(input);
  applyEffects(copy, option.effects);
  applyAbsence(copy, event!, optionId);
  validateCase({ ...copy.project, events: [] });
  return forecast(copy);
}
export function activityLabel(run: RunState, t: Task) {
  const a = run.activities[t.id];
  if (a.status === "done") return "Complete";
  if (a.status === "active")
    return activeAllocation(run).paused.has(t.id)
      ? "Blocked"
      : t.supplierWait
        ? "Waiting"
        : "Working";
  if (
    run.project.events.some(
      (e) => e.taskId === t.id && e.id === run.pendingEventId,
    )
  )
    return "Decision";
  if (!dependenciesMet(run, t)) return "Blocked";
  if (a.releaseDay > run.day + 1 || t.supplierWait) return "Waiting";
  const { usage } = activeAllocation(run);
  if (t.resources.some((id) => (usage[id] ?? 0) >= capacity(run, id)))
    return "Blocked";
  return "Ready";
}
function applyAbsence(
  run: RunState,
  event: ProjectCase["events"][number],
  optionId: string,
) {
  const absence = event.absence;
  if (!absence) return;
  const task = run.project.tasks.find((t) => t.id === event.taskId)!;
  const cover = optionId === absence.coverOption;
  // Early reservations take effect when the assignment would start.
  const start =
    cover && !dependenciesMet(run, task)
      ? forecast(run).activities[task.id].startDay!
      : run.day + 1;
  const a: Availability = {
    resource: absence.resource,
    start,
    returnDay: start + absence.days,
    seats: 1,
    reason: "absence",
    policy: "pause",
    cover,
    eventId: event.id,
  };
  (run.availability ??= []).push(a);
}
export function chooseDecision(
  input: RunState,
  eventId: string,
  optionId: string,
  approved = false,
): RunState {
  if (input.pendingEventId !== eventId)
    throw new Error("This decision is not currently pending.");
  const run = structuredClone(input);
  const event = run.project.events.find((e) => e.id === eventId);
  const option = event?.options.find((o) => o.id === optionId);
  if (!event || !option) throw new Error("Unknown decision.");
  const concession = option.effects.acceptanceChange;
  if (concession && !approved)
    throw new Error(
      "Record customer or sponsor approval before accepting a concession.",
    );
  const before = forecast(input);
  if (concession)
    run.log.push({
      day: run.day,
      type: "note",
      eventId,
      optionId,
      approvedBy: concession.approver,
      messageId: "approval",
      parameters: {
        approver: concession.approver,
        description: concession.description,
      },
      message: `Acceptance concession approved by ${concession.approver}: ${concession.description}`,
    });
  applyEffects(run, option.effects);
  applyAbsence(run, event, optionId);
  run.log.push({
    day: run.day,
    type: "decision",
    message: option.title,
    eventId,
    optionId,
    costCents: option.effects.immediateCostCents,
    ...(concession ? { approvedBy: concession.approver } : {}),
    impact: impact(before, run),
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
      const prior = forecast(run);
      applyEffects(run, option.risk.effects);
      run.log.push({
        day: run.day,
        type: "risk",
        impact: impact(prior, run),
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
  // Completed work is the actual result, not a new day to simulate.
  if (run.status === "completed") return structuredClone(run);
  const copy = {
    ...structuredClone(run),
    pendingEventId: null,
    deferredEffects: [],
    status: "running" as const,
  };
  // An open absence has a mandatory review after one day. Only the
  // conditional projection assumes a return at that review.
  for (const a of copy.availability ?? [])
    if (a.returnDay === null && lost(a))
      a.returnDay = Math.max(a.start + 1, run.day + 1);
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
export function money(
  cents: number,
  unit: MoneyUnit | string = "EUR",
  locale?: string,
) {
  const { currency, minorPerUnit: scale = 100 } =
    typeof unit === "string"
      ? { currency: unit, minorPerUnit: currencyScale(unit) }
      : unit;
  const digits = Math.log10(scale);
  const selected =
    locale ??
    (typeof document !== "undefined"
      ? document.documentElement.dataset.locale
      : undefined);
  return new Intl.NumberFormat(
    selected ?? (currency === "EUR" ? "fr-FR" : undefined),
    {
      style: "currency",
      currency,
      currencyDisplay:
        currency !== "EUR" && (selected || typeof unit !== "string")
          ? "code"
          : "symbol",
      minimumFractionDigits: cents % scale ? digits : 0,
      maximumFractionDigits: digits,
    },
  ).format(cents / scale);
}
export function report(run: RunState) {
  const plan = baseline(run.original, run.startDate);
  const projected = run.status === "completed" ? run : forecast(run);
  return {
    baselineCents: plan.spentCents,
    varianceCents: projected.spentCents - plan.spentCents,
    overheadCents: projected.day * (run.project.overheadCents ?? 0),
    baselineDays: plan.day,
    forecastDays: projected.day,
    slippage: projected.day - plan.day,
    budgetVarianceCents: projected.spentCents - run.project.budgetCents,
    forecastCents: projected.spentCents,
    bottlenecks: run.project.tasks
      .filter((t) => run.activities[t.id].blockedDays > 0)
      .map((t) => ({
        task: t.name,
        days: run.activities[t.id].blockedDays,
        waits: run.activities[t.id].waits ?? [],
      })),
    escapedDefects: run.escapedDefects,
    decisions: Object.keys(run.decisions).length,
  };
}

export type PlanAction = {
  kind:
    "priority" | "defer" | "reserve" | "availability" | "return" | "followUp";
  followUp?: FollowUp;
  target: string;
  interval?: Availability;
};
export function planChange(input: RunState, action: PlanAction): RunState {
  if (action.kind === "followUp") {
    const index = Number(action.target);
    if (
      !Number.isSafeInteger(index) ||
      String(index) !== action.target ||
      !input.log[index]
    )
      throw Error("Unknown evidence.");
    const followUp = followUpSchema.parse(action.followUp);
    return {
      ...input,
      version: input.version + 1,
      followUps: { ...input.followUps, [index]: followUp },
    };
  }
  if (input.status !== "running" || input.pendingEventId)
    throw new Error("Resolve open decisions before changing the plan.");
  if (action.kind === "availability" || action.kind === "return") {
    const run = structuredClone(input);
    const pool = run.project.resources.find((r) => r.id === action.target);
    if (!pool) throw new Error("Unknown resource.");
    const list = (run.availability ??= []);
    let message: string;
    let recorded: Availability;
    if (action.kind === "return") {
      const current = list.find(
        (a) =>
          a.resource === pool.id && a.returnDay === null && a.start <= run.day,
      );
      if (!current) throw new Error("No open interval.");
      current.returnDay = run.day + 1;
      recorded = current;
      message = pool.name + " · Return D" + current.returnDay;
    } else {
      const a = availabilitySchema.parse(action.interval);
      if (
        a.policy === "continue" &&
        !run.project.tasks.some(
          (t) => t.autonomousAfterStart && t.resources.includes(pool.id),
        )
      )
        throw Error(
          "Active work may continue only for tasks explicitly marked independent after start.",
        );
      if (
        a.eventId ||
        a.resource !== pool.id ||
        a.start <= run.day ||
        (a.returnDay ?? Infinity) <= a.start ||
        a.seats > pool.capacity ||
        list.some(
          (b) =>
            b.resource === a.resource &&
            b.start < (a.returnDay ?? Infinity) &&
            a.start < (b.returnDay ?? Infinity),
        )
      )
        throw new Error("Check dates, capacity and overlapping intervals.");
      list.push(a);
      recorded = a;
      message =
        pool.name +
        " · " +
        a.reason +
        " D" +
        a.start +
        " · " +
        (a.returnDay ? "Return D" + a.returnDay : "Return unknown") +
        (a.cover ? " · Qualified cover" : "");
    }
    const before = forecast(input),
      after = forecast(run);
    const affectedTasks = run.project.tasks
      .filter((t) => {
        const old = before.activities[t.id],
          next = after.activities[t.id];
        return (
          old.startDay !== next.startDay || old.finishDay !== next.finishDay
        );
      })
      .map((t) => t.id);
    run.log.push({
      day: run.day,
      type: "note",
      message,
      affectedTasks,
      interval: { ...recorded },
      messageId:
        action.kind === "return" ? "availability.return" : "availability.set",
      parameters: {
        resource: pool.id,
        start: action.kind === "return" ? run.day + 1 : recorded.start,
      },
      impact: {
        before: before.day,
        after: after.day,
        cost: after.spentCents - before.spentCents,
      },
    });
    run.version++;
    return run;
  }
  if (action.kind === "reserve") {
    const event = input.project.events.find((e) => e.id === action.target);
    const option = event?.options.find((o) => o.reserveEarly);
    if (
      !event ||
      !option ||
      input.decisions[event.id] ||
      input.activities[event.taskId].status !== "waiting"
    )
      throw new Error("Cover is no longer available.");
    const run = chooseDecision(
      { ...input, pendingEventId: event.id },
      event.id,
      option.id,
    );
    run.log.push({
      day: run.day,
      type: "note",
      eventId: event.id,
      messageId: "plan.reserve",
      message:
        "Qualified cover reserved before the disruption. The original resource plan stays on schedule.",
    });
    return run;
  }
  const task = input.project.tasks.find((t) => t.id === action.target);
  if (
    !task ||
    input.activities[task.id].status !== "waiting" ||
    task.supplierWait
  )
    throw new Error("Only unstarted work can be rescheduled.");
  const run = structuredClone(input);
  const before = forecast(input);
  let message: string;
  if (action.kind === "priority") {
    if (!task.resources.length || run.priorityId === task.id)
      throw new Error("Choose another staffed activity.");
    run.priorityId = task.id;
    message = "First claim on available resources when ready: " + task.name;
  } else {
    if (
      !dependenciesMet(run, task) ||
      run.activities[task.id].releaseDay > run.day + 1
    )
      throw new Error("Only ready work can be deferred.");
    run.activities[task.id].releaseDay = run.day + 2;
    message = "Deferred one working day: " + task.name;
  }
  const delta = impact(before, run);
  if (action.kind === "defer" && delta.after > delta.before)
    throw new Error("Deferral would delay the forecast finish.");
  run.log.push({
    type: "note",
    day: run.day,
    taskId: task.id,
    messageId: action.kind === "priority" ? "plan.priority" : "plan.defer",
    message,
    impact: delta,
  });
  run.version++;
  return run;
}

export function acceptanceChecklist(run: RunState) {
  const checks = run.project.events.flatMap((event) => {
    const option = event.options.find((o) => o.id === run.decisions[event.id]);
    const concession = option?.effects.acceptanceChange;
    if (!event.criterion && !concession) return [];
    const approval = run.log.find(
      (l) => l.type === "decision" && l.eventId === event.id,
    )?.approvedBy;
    const failure = run.log.some(
      (l) => l.eventId === event.id && l.type === "risk",
    );
    const evidenceId =
      (failure && option?.risk?.atTaskId) ||
      event.evidenceTaskId ||
      event.taskId;
    const evidence = run.activities[evidenceId];
    const status = concession
      ? approval
        ? "Approved concession"
        : "Failed"
      : failure && evidence.status !== "done"
        ? "Failed"
        : !option || evidence.status !== "done"
          ? "Deferred"
          : "Met";
    return [
      {
        name: event.criterion ?? event.title,
        status,
        detail: concession
          ? (approval ?? "No recorded approval") +
            " · " +
            concession.description
          : run.project.tasks.find((t) => t.id === evidenceId)!.name,
      },
    ];
  });
  return [
    ...checks,
    {
      name: "Required work and recovery",
      status: run.status === "completed" ? "Met" : "Deferred",
      detail: "All scheduled activities, including required corrective work.",
    },
  ];
}
