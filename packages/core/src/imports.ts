import { suggestRoom, suggestEvents } from "./importSuggestions";
import {
  minorUnits,
  currencyScale,
  validateCase,
  type LinkType,
  type ProjectCase,
  type Task,
} from "./model";

export interface ImportDraft {
  schema_version: string;
  status: string;
  source: { filename: string; sha256: string; format: string };
  tasks: {
    source: Record<string, unknown>;
    raw: Record<string, unknown>;
    fields: Record<string, unknown>;
  }[];
  metadata: Record<string, unknown>;
  issues: {
    field: string;
    message: string;
    source?: Record<string, unknown>;
  }[];
  notes: string[];
}
export interface TaskRow {
  id: string;
  name: string;
  duration: string;
  cost: string;
  predecessors: string;
  predecessorLinks?: Record<string, { type: LinkType; lagDays: number }>;
  resources: string;
  resourceCapacities?: Record<string, number>;
  room: Task["room"];
  autonomousAfterStart?: boolean;
  startDate?: string;
  source?: Record<string, unknown>;
}
const scalar = (value: unknown): string =>
  value === null || value === undefined
    ? ""
    : Array.isArray(value)
      ? value.map(scalar).join(", ")
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
const addDraftIssue = (
  draft: ImportDraft,
  field: string,
  message: string,
  source?: Record<string, unknown>,
) => {
  const exists = draft.issues.some(
    (issue) =>
      issue.field === field &&
      issue.message === message &&
      JSON.stringify(issue.source ?? null) === JSON.stringify(source ?? null),
  );
  if (!exists)
    draft.issues.push({ field, message, ...(source ? { source } : {}) });
};
export function durationDays(
  value: unknown,
  unit: unknown,
  hoursPerDay: number,
): string {
  const text = scalar(value).trim();
  if (!text) return "";
  const iso = text.match(
    /^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/,
  );
  if (iso)
    return String(
      (Number(iso[1] || 0) +
        Number(iso[2] || 0) / 60 +
        Number(iso[3] || 0) / 3600) /
        hoursPerDay,
    );
  const amount = text.match(/^(\d+(?:\.\d+)?)\s*(d(?:ays?)?|h(?:ours?)?)?$/i);
  if (!amount) return "";
  const u = (amount[2] || scalar(unit)).toLowerCase();
  if (u.startsWith("h")) return String(Number(amount[1]) / hoursPerDay);
  if (u.startsWith("d") || u === "") return amount[1];
  return "";
}
// A bare dollar sign is ambiguous across regions. Only explicit codes and
// unambiguous symbols override the user's selection.
const priced = /^(?:([A-Z]{3}|[€$£])\s*)?(\d+(?:\.\d+)?)(?:\s*([A-Z]{3}))?$/i;
export function draftCurrency(draft: ImportDraft) {
  const codes = new Set<string>();
  const add = (value: unknown) => {
    const code = scalar(value).trim().toUpperCase();
    if (code && code !== "$")
      codes.add(code === "€" ? "EUR" : code === "£" ? "GBP" : code);
  };
  add(draft.metadata.currency);
  add(draft.metadata.CurrencyCode);
  for (const { fields } of draft.tasks) {
    add(fields.currency);
    const match = scalar(fields.cost).trim().match(priced);
    add(match?.[1]);
    add(match?.[3]);
  }
  if (codes.size > 1)
    throw Error("Multiple currencies found. Use one currency per project.");
  const [code] = codes;
  if (code) currencyScale(code);
  return code;
}
export function draftRows(draft: ImportDraft, hoursPerDay = 8): TaskRow[] {
  const m = draft.metadata as any;
  const sourceResources = (m.Resources?.Resource || []) as any[];
  const assignments = (m.Assignments?.Assignment || []) as any[];
  const resourceInfo = new Map<
    string,
    { name: string; capacity: number; rate: string; perUse: string }
  >();
  for (const resource of sourceResources) {
    const units = Number(scalar(resource.MaxUnits));
    resourceInfo.set(scalar(resource.UID), {
      name: scalar(resource.Name) || scalar(resource.UID),
      rate: scalar(resource.StandardRate).trim(),
      perUse: scalar(resource.CostPerUse).trim(),
      capacity:
        Number.isFinite(units) && units > 0
          ? Math.min(100, Math.max(1, Math.round(units)))
          : 1,
    });
  }
  const byId = new Map(
    draft.tasks.map((task) => [scalar(task.fields.id), task]),
  );
  const isMilestone = (task: (typeof draft.tasks)[number]) =>
    String(task.fields.milestone ?? "") === "1";
  // MSPDI LagFormat values for working-time minutes/hours/days/weeks and their
  // estimated variants. Elapsed and percent formats cannot be mapped to working
  // days and stay review issues.
  const supportedLagFormats = new Set([
    "",
    "3",
    "5",
    "7",
    "9",
    "11",
    "35",
    "37",
    "39",
    "41",
    "43",
  ]);
  // MSPDI predecessor Type codes: 0=FF, 1=FS, 2=SF, 3=SS.
  const mspdiLinkTypes: Record<string, LinkType> = {
    "0": "FF",
    "1": "FS",
    "2": "SF",
    "3": "SS",
  };
  const linkDetails = (task: (typeof draft.tasks)[number], link: any) => {
    const type = scalar(link.Type),
      lag = scalar(link.LinkLag),
      format = scalar(link.LagFormat),
      uid = scalar(link.PredecessorUID);
    // LinkLag is stored in tenths of a minute regardless of LagFormat; negative
    // values are leads. Elapsed and percent LagFormats cannot be mapped to
    // working days.
    const tenths = lag.trim() === "" ? 0 : Number(lag);
    const lagMinutes = Number.isFinite(tenths) ? tenths / 10 : NaN;
    const lagDays = lagMinutes / (hoursPerDay * 60);
    const unsupported =
      (type !== "" && !mspdiLinkTypes[type]) ||
      !Number.isFinite(lagDays) ||
      (lagMinutes !== 0 && !supportedLagFormats.has(format));
    if (unsupported)
      addDraftIssue(
        draft,
        "predecessors",
        `Predecessor ${uid || "unknown"} uses link type ${type || "1"} with lag ${lag || "0"}${format ? ` (${format})` : ""}; imported as finish-to-start without lag. Review required.`,
        task.source,
      );
    return {
      id: uid,
      type: (type ? mspdiLinkTypes[type] : "FS") ?? "FS",
      lagDays: unsupported ? 0 : Number(lagDays.toFixed(4)),
    };
  };
  const predecessorLinks = (
    task: (typeof draft.tasks)[number],
    seen = new Set<string>(),
  ): { id: string; type: LinkType; lagDays: number }[] => {
    const links = Array.isArray(task.fields.predecessors)
      ? task.fields.predecessors
      : [];
    return links.flatMap((link: any) => {
      const { id, type, lagDays } = linkDetails(task, link);
      if (!id || seen.has(id)) return [];
      seen.add(id);
      const target = byId.get(id);
      if (!target || !isMilestone(target)) return [{ id, type, lagDays }];
      addDraftIssue(
        draft,
        "predecessors",
        `Milestone ${scalar(target.fields.name) || id} was excluded; successor links use its predecessors.`,
        target.source,
      );
      return predecessorLinks(target, seen);
    });
  };
  return draft.tasks
    .filter(
      (t) =>
        String(t.fields.summary) !== "1" &&
        String(t.fields.milestone ?? "") !== "1",
    )
    .map((t) => {
      const f = t.fields;
      let pred = scalar(f.predecessors);
      let assigned = "";
      let cost = scalar(f.cost).trim();
      let predecessorLinksMap:
        Record<string, { type: LinkType; lagDays: number }> | undefined;
      let resourceCapacities: Record<string, number> | undefined;
      if (["pod", "xml"].includes(draft.source.format)) {
        if (Array.isArray(f.predecessors)) {
          const links = new Map<string, { type: LinkType; lagDays: number }>();
          for (const link of predecessorLinks(t)) {
            const current = links.get(link.id);
            if (!current || Math.abs(link.lagDays) > Math.abs(current.lagDays))
              links.set(link.id, { type: link.type, lagDays: link.lagDays });
          }
          pred = [...links.keys()].join(", ");
          const kept = Object.fromEntries(
            [...links].filter(
              ([, link]) => link.type !== "FS" || link.lagDays !== 0,
            ),
          );
          if (Object.keys(kept).length) predecessorLinksMap = kept;
        }
        const taskAssignments = assignments.filter(
          (a) => scalar(a.TaskUID) === scalar(f.id),
        );
        if (!cost) {
          const fixed = scalar(t.raw.FixedCost).trim();
          let total = Number(fixed);
          for (const assignment of taskAssignments) {
            const amount = scalar(assignment.Cost).trim();
            if (amount) {
              total += Number(amount);
              continue;
            }
            // Work is already adjusted for allocation. MSPDI StandardRate is
            // hourly, irrespective of the display unit (StandardRateFormat).
            const resource = resourceInfo.get(scalar(assignment.ResourceUID));
            const work = durationDays(assignment.Work, "hours", 1);
            if (
              !resource ||
              (!resource.rate && !resource.perUse) ||
              (Number(resource.rate) !== 0 && !work)
            ) {
              total = NaN;
              break;
            }
            total +=
              Number(work) * Number(resource.rate) + Number(resource.perUse);
          }
          if (Number.isFinite(total) && (fixed || taskAssignments.length))
            cost = String(Number(total.toFixed(8)));
          else if (taskAssignments.length)
            addDraftIssue(
              draft,
              "cost",
              "Incomplete assignment costs or resource rates. Enter the task total.",
              t.source,
            );
        }
        const assignedResources = taskAssignments
          .map((a) => {
            const info = resourceInfo.get(scalar(a.ResourceUID));
            return {
              name: info?.name || scalar(a.ResourceUID),
              capacity: info?.capacity ?? 1,
            };
          })
          .filter((r) => r.name);
        assigned = [...new Set(assignedResources.map((r) => r.name))].join(
          ", ",
        );
        if (assignedResources.length) {
          resourceCapacities = {};
          for (const resource of assignedResources)
            resourceCapacities[resource.name] = Math.max(
              resourceCapacities[resource.name] ?? 1,
              resource.capacity,
            );
        }
      } else assigned = scalar(f.resources);
      const explicit = cost.match(priced);
      if (explicit) cost = explicit[2];
      const start = scalar(f.start).slice(0, 10);
      return {
        id: scalar(f.id),
        name: scalar(f.name),
        duration: durationDays(f.duration, f.duration_unit, hoursPerDay),
        cost,
        predecessors: pred,
        ...(predecessorLinksMap
          ? { predecessorLinks: predecessorLinksMap }
          : {}),
        resources: assigned,
        ...(resourceCapacities ? { resourceCapacities } : {}),
        room: suggestRoom(scalar(f.name), assigned, scalar(f.room)),
        ...(/^\d{4}-\d{2}-\d{2}$/.test(start) ? { startDate: start } : {}),
        source: t.source,
      };
    });
}
export function projectFromRows(
  rows: TaskRow[],
  meta: {
    id: string;
    title: string;
    description: string;
    currency: string;
    minorPerUnit?: number;
    budget: string;
    deadline: string;
    plannedStartDate?: string;
    assumptions?: string[];
    events?: ProjectCase["events"];
  },
): ProjectCase {
  const scale = meta.minorPerUnit ?? currencyScale(meta.currency);
  const names = [
    ...new Set(
      rows.flatMap((r) =>
        r.resources
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ),
  ];
  const capacities = new Map<string, number>();
  for (const row of rows)
    for (const [name, value] of Object.entries(row.resourceCapacities ?? {})) {
      const capacity = Math.round(Number(value));
      if (!Number.isFinite(capacity) || capacity < 1) continue;
      capacities.set(
        name,
        Math.min(100, Math.max(capacities.get(name) ?? 1, capacity)),
      );
    }
  const number = (value: string, label: string) => {
    if (value.trim() === "" || !Number.isFinite(Number(value)))
      throw new Error(`Enter ${label}.`);
    return Number(value);
  };
  return validateCase({
    id: meta.id,
    title: meta.title,
    description: meta.description,
    currency: meta.currency,
    ...(scale !== 100 ? { minorPerUnit: scale } : {}),
    budgetCents: minorUnits(number(meta.budget, "the project budget"), scale),
    deadlineDays: number(meta.deadline, "the deadline in working days"),
    ...(meta.plannedStartDate
      ? { plannedStartDate: meta.plannedStartDate }
      : {}),
    sector: "Your project",
    origin: "imported",
    workingDays: [1, 2, 3, 4, 5],
    resources: names.map((name) => ({
      id: name,
      name,
      capacity: capacities.get(name) ?? 1,
    })),
    tasks: rows.map((r) => ({
      id: r.id,
      name: r.name,
      duration: number(
        r.duration,
        `duration for ${r.name || r.id || "each activity"}`,
      ),
      costCents: minorUnits(
        number(r.cost, `cost for ${r.name || r.id || "each activity"}`),
        scale,
      ),
      predecessors: r.predecessors
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((id) => ({
          id,
          ...(r.predecessorLinks?.[id] ?? { type: "FS" as const, lagDays: 0 }),
        })),
      resources: r.resources
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      room: r.room,
      ...(r.autonomousAfterStart ? { autonomousAfterStart: true } : {}),
      ...(r.startDate ? { notBeforeDate: r.startDate } : {}),
    })),
    events: meta.events ?? (rows.some(r => r.source) ? suggestEvents(rows, scale) : []),
    assumptions: meta.assumptions || [],
  });
}
