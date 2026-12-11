import { validateCase, type ProjectCase, type Task } from "./model";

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
  resources: string;
  room: Task["room"];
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
export function draftRows(draft: ImportDraft, hoursPerDay = 8): TaskRow[] {
  const m = draft.metadata as any;
  const sourceResources = (m.Resources?.Resource || []) as any[];
  const assignments = (m.Assignments?.Assignment || []) as any[];
  return draft.tasks
    .filter((t) => String(t.fields.summary) !== "1")
    .map((t) => {
      const f = t.fields;
      let pred = scalar(f.predecessors);
      if (
        ["pod", "xml"].includes(draft.source.format) &&
        Array.isArray(f.predecessors)
      ) {
        pred = f.predecessors
          .map((p: any) => {
            const type = scalar(p.Type),
              lag = scalar(p.LinkLag);
            return (type && type !== "1") || (lag && Number(lag) !== 0)
              ? `${scalar(p.PredecessorUID)} [review link type ${type}, lag ${lag}]`
              : scalar(p.PredecessorUID);
          })
          .join(", ");
      }
      let cost = scalar(f.cost).trim();
      const explicit = cost.match(
        /^(?:[A-Z]{3}\s*|[€$£]\s*)?(\d+(?:\.\d{1,2})?)(?:\s*[A-Z]{3})?$/,
      );
      if (explicit) cost = explicit[1];
      const start = scalar(f.start).slice(0, 10);
      const assigned = ["pod", "xml"].includes(draft.source.format)
        ? assignments
            .filter((a) => scalar(a.TaskUID) === scalar(f.id))
            .map((a) => {
              const r = sourceResources.find(
                (r) => scalar(r.UID) === scalar(a.ResourceUID),
              );
              return r
                ? scalar(r.Name) || scalar(r.UID)
                : scalar(a.ResourceUID);
            })
            .join(", ")
        : scalar(f.resources);
      return {
        id: scalar(f.id),
        name: scalar(f.name),
        duration: durationDays(f.duration, f.duration_unit, hoursPerDay),
        cost,
        predecessors: pred,
        resources: assigned,
        room: "Planning",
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
    budget: string;
    deadline: string;
    plannedStartDate?: string;
    assumptions?: string[];
  },
): ProjectCase {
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
    budgetCents: Math.round(number(meta.budget, "the project budget") * 100),
    deadlineDays: number(meta.deadline, "the deadline in working days"),
    ...(meta.plannedStartDate
      ? { plannedStartDate: meta.plannedStartDate }
      : {}),
    sector: "Your project",
    origin: "imported",
    workingDays: [1, 2, 3, 4, 5],
    resources: names.map((name) => ({ id: name, name, capacity: 1 })),
    tasks: rows.map((r) => ({
      id: r.id,
      name: r.name,
      duration: number(
        r.duration,
        `duration for ${r.name || r.id || "each activity"}`,
      ),
      costCents: Math.round(
        number(r.cost, `cost for ${r.name || r.id || "each activity"}`) * 100,
      ),
      predecessors: r.predecessors
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      resources: r.resources
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      room: r.room,
      ...(r.startDate ? { notBeforeDate: r.startDate } : {}),
    })),
    events: [],
    assumptions: meta.assumptions || [],
  });
}
export function charterText(project: ProjectCase) {
  return `# ${project.title}\n\n${project.description}\n\n## Objectives and scope\n\n${project.tasks.map((t) => `- ${t.name}`).join("\n")}\n\n## Constraints\n\nBudget: ${(project.budgetCents / 100).toFixed(2)} ${project.currency}\nDeadline: ${project.deadlineDays} working days\n\n## Resources\n\n${project.resources.map((r) => `- ${r.name}: capacity ${r.capacity}`).join("\n")}\n\n## Assumptions\n\n${project.assumptions.map((a) => `- ${a}`).join("\n")}\n\n## Risks and responses\n\n${project.events.map((e) => `### ${e.title}\n\n${e.description}\n\n${e.options.map((o) => `- ${o.title}: ${o.description}`).join("\n")}`).join("\n\n") || "No risk events have been defined. Review required."}\n\n## Approval\n\nPrepared from the reviewed project case. Sponsor and project manager approval remain to be recorded.\n`;
}
