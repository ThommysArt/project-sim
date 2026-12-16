import { z } from "zod";

export const rooms = [
  "Executive Management",
  "Open Space",
  "Project Control Center",
  "Finance & Resources",
  "Client Meeting Room",
  "Engineering & Innovation Lab",
  "Human Resources",
  "Break Room",
] as const;
// Accept saved cases from the orbital station layout and the original Among Us
// station rooms.
export const legacyRooms: Record<string, string> = {
  Commons: "Break Room",
  Planning: "Project Control Center",
  Stores: "Finance & Resources",
  Power: "Engineering & Innovation Lab",
  Clinic: "Human Resources",
  Observatory: "Project Control Center",
  "Energy Lab": "Engineering & Innovation Lab",
  Fabrication: "Engineering & Innovation Lab",
  Assembly: "Engineering & Innovation Lab",
  Materials: "Finance & Resources",
  Garden: "Break Room",
  "Mission Control": "Project Control Center",
  "Protection Lab": "Finance & Resources",
  Signals: "Client Meeting Room",
  Cafeteria: "Break Room",
  Admin: "Project Control Center",
  Storage: "Finance & Resources",
  Electrical: "Engineering & Innovation Lab",
  MedBay: "Human Resources",
  Security: "Project Control Center",
  Reactor: "Engineering & Innovation Lab",
  "Upper Engine": "Engineering & Innovation Lab",
  "Lower Engine": "Engineering & Innovation Lab",
  Weapons: "Finance & Resources",
  O2: "Break Room",
  Navigation: "Project Control Center",
  Shields: "Finance & Resources",
  Communications: "Client Meeting Room",
};
export const roomName = (name: string) => legacyRooms[name] ?? name;
export const linkTypes = ["FS", "SS", "FF", "SF"] as const;
export type LinkType = (typeof linkTypes)[number];
export const predecessorLinkSchema = z.preprocess(
  (value) => (typeof value === "string" ? { id: value } : value),
  z.object({
    id: z.string().trim().min(1).max(80),
    type: z.enum(linkTypes).default("FS"),
    lagDays: z.number().min(-3650).max(3650).default(0),
  }),
);
export type PredecessorLink = z.infer<typeof predecessorLinkSchema>;
export function linkLabel(link: PredecessorLink, name = link.id) {
  if (link.type === "FS" && link.lagDays === 0) return name;
  const lag =
    link.lagDays === 0 ? "" : `${link.lagDays > 0 ? "+" : ""}${link.lagDays}d`;
  return `${name} ${link.type}${lag}`;
}
const cents = z.number().int().min(0).max(1e12);
export const taskSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(240),
  duration: z.number().int().min(1).max(3650),
  costCents: cents,
  predecessors: z.array(predecessorLinkSchema).default([]),
  resources: z.array(z.string()).default([]),
  room: z.preprocess(
    (value) =>
      typeof value === "string" ? (legacyRooms[value] ?? value) : value,
    z.enum(rooms).default("Project Control Center"),
  ),
  description: z.string().default(""),
  supplierWait: z.boolean().optional(),
  notBeforeDate: z.string().date().optional(),
});
export type Task = z.infer<typeof taskSchema>;
export const effectsSchema = z.object({
  taskChanges: z
    .array(
      z.object({
        taskId: z.string(),
        durationDelta: z.number().int().default(0),
        costDeltaCents: z.number().int().default(0),
        waitDays: z.number().int().min(0).default(0),
        predecessors: z.array(predecessorLinkSchema).optional(),
      }),
    )
    .default([]),
  addTasks: z.array(taskSchema).default([]),
  immediateCostCents: cents.default(0),
  escapedDefects: z.number().int().min(0).default(0),
  note: z.string().default(""),
  acceptanceChange: z
    .object({
      approver: z.string().trim().min(1),
      description: z.string().trim().min(1),
    })
    .optional(),
});
export type Effects = z.infer<typeof effectsSchema>;
export const eventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  taskId: z.string(),
  category: z.string(),
  criterion: z.string().optional(),
  evidenceTaskId: z.string().optional(),
  options: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string(),
        effects: effectsSchema,
        reserveEarly: z.boolean().optional(),
        exposure: z
          .object({
            probability: z.number().min(0).max(1),
            description: z.string().min(1),
          })
          .optional(),
        risk: z
          .object({
            probability: z.number().min(0).max(1),
            atTaskId: z.string().optional(),
            description: z.string(),
            effects: effectsSchema,
          })
          .optional(),
      }),
    )
    .min(2),
});
export type ProjectEvent = z.infer<typeof eventSchema>;
export const caseSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  description: z.string().default(""),
  sector: z.string().default("Custom project"),
  currency: z.string().regex(/^[A-Z]{3}$/),
  overheadCents: cents.optional(),
  budgetCents: cents,
  deadlineDays: z.number().int().min(1).max(3650),
  plannedStartDate: z.string().date().optional(),
  workingDays: z
    .array(z.number().int().min(0).max(6))
    .min(1)
    .default([1, 2, 3, 4, 5]),
  resources: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      capacity: z.number().int().min(1).max(100),
    }),
  ),
  tasks: z.array(taskSchema).min(1).max(1000),
  events: z.array(eventSchema).default([]),
  assumptions: z.array(z.string()).default([]),
  origin: z.enum(["teaching", "imported", "authored"]).default("authored"),
});
export type ProjectCase = z.infer<typeof caseSchema>;

export function validateCase(value: unknown): ProjectCase {
  const project = caseSchema.parse(value);
  const taskIds = new Set<string>(),
    resourceIds = new Set<string>();
  for (const r of project.resources) {
    if (resourceIds.has(r.id))
      throw new Error(`Duplicate resource ID: ${r.id}`);
    resourceIds.add(r.id);
  }
  for (const t of project.tasks) {
    if (taskIds.has(t.id)) throw new Error(`Duplicate activity ID: ${t.id}`);
    taskIds.add(t.id);
  }
  for (const t of project.tasks) {
    if (t.supplierWait && (t.resources.length || t.costCents))
      throw new Error("Supplier lead time must have zero cost and no staff.");
    for (const link of t.predecessors)
      if (!taskIds.has(link.id))
        throw new Error(`${t.name}: predecessor ${link.id} does not exist.`);
    for (const id of t.resources)
      if (!resourceIds.has(id))
        throw new Error(`${t.name}: resource ${id} does not exist.`);
    if (new Set(t.resources).size !== t.resources.length)
      throw new Error(`${t.name}: repeated resource assignment.`);
  }
  const checked = new Set<string>(),
    stack = new Set<string>();
  const visit = (id: string) => {
    if (stack.has(id))
      throw new Error("Activity dependencies contain a cycle.");
    if (checked.has(id)) return;
    stack.add(id);
    project.tasks
      .find((t) => t.id === id)!
      .predecessors.forEach((link) => visit(link.id));
    stack.delete(id);
    checked.add(id);
  };
  project.tasks.forEach((t) => visit(t.id));
  const eventIds = new Set<string>();
  for (const event of project.events) {
    if (eventIds.has(event.id)) throw new Error("Duplicate event ID.");
    eventIds.add(event.id);
    if (event.evidenceTaskId && !taskIds.has(event.evidenceTaskId))
      throw new Error("Missing acceptance evidence activity.");
    if (!taskIds.has(event.taskId))
      throw new Error(`Event ${event.title} has no trigger activity.`);
    if (new Set(event.options.map((o) => o.id)).size !== event.options.length)
      throw new Error("Duplicate decision ID.");
    for (const option of event.options) {
      if (
        option.risk?.atTaskId &&
        !taskIds.has(option.risk.atTaskId) &&
        !option.effects.addTasks.some((t) => t.id === option.risk?.atTaskId)
      )
        throw new Error("Risk references a missing activity.");
      if (
        option.reserveEarly &&
        (option.effects.acceptanceChange ||
          option.risk ||
          option.effects.taskChanges.length ||
          option.effects.addTasks.length)
      )
        throw new Error("Early reservations must be fixed-price cover.");
      for (const effects of [option.effects, option.risk?.effects].filter(
        Boolean,
      ) as Effects[]) {
        const ids = new Set([...taskIds, ...effects.addTasks.map((t) => t.id)]);
        for (const change of effects.taskChanges)
          if (!ids.has(change.taskId))
            throw new Error(
              `Decision references missing activity ${change.taskId}.`,
            );
        for (const task of effects.addTasks) {
          if (taskIds.has(task.id))
            throw new Error(`Decision adds existing activity ${task.id}.`);
          for (const r of task.resources)
            if (!resourceIds.has(r))
              throw new Error(`Decision references missing resource ${r}.`);
        }
      }
    }
  }
  return project;
}

export interface ActivityState {
  id: string;
  worked: number;
  status: "waiting" | "active" | "done";
  startDay: number | null;
  finishDay: number | null;
  releaseDay: number;
  spentCents: number;
  blockedDays: number;
  waits?: {
    resource: string;
    holders: string[];
    start: number;
    days: number;
    finishGain?: number;
    priorityGain?: number;
    competing: boolean;
  }[];
}
export interface RunLog {
  day: number;
  type: "start" | "complete" | "decision" | "event" | "risk" | "note";
  message: string;
  taskId?: string;
  eventId?: string;
  optionId?: string;
  impact?: { before: number; after: number; cost: number };
  approvedBy?: string;
  costCents?: number;
}
export interface RunSnapshot {
  day: number;
  spentCents: number;
  completed: number;
}
export interface RunState {
  project: ProjectCase;
  original: ProjectCase;
  seed: number;
  startDate: string;
  day: number;
  version: number;
  activities: Record<string, ActivityState>;
  priorityId?: string;
  decisions: Record<string, string>;
  pendingEventId: string | null;
  spentCents: number;
  escapedDefects: number;
  status: "running" | "decision" | "completed";
  log: RunLog[];
  snapshots: RunSnapshot[];
  deferredEffects: {
    taskId: string;
    effects: Effects;
    message: string;
    eventId: string;
  }[];
}
