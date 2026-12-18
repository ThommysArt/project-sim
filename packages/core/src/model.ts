import { currencyDigits } from "./currencyDigits";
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
// ISO 4217 List One (SIX, 2026-09-17), entries with a numeric minor unit.
// Keep the catalog identical in browsers, workers and hosted mutations.
export const currencies = Object.keys(currencyDigits);
export function currencyScale(code: string) {
  if (!Object.hasOwn(currencyDigits, code))
    throw Error("Unsupported currency.");
  return 10 ** currencyDigits[code];
}
export type MoneyUnit = { currency: string; minorPerUnit?: number };
export function minorUnits(value: number, scale = 100) {
  if (!Number.isFinite(value)) throw new Error("Invalid monetary amount.");
  const [mantissa, exponent = "0"] = Math.abs(value).toString().split("e");
  const amount = Math.round(
    Number(mantissa + "e" + (Number(exponent) + Math.log10(scale))),
  );
  if (!Number.isSafeInteger(amount)) throw Error("Invalid monetary amount.");
  return Math.sign(value) * amount;
}
export function checkBaseCurrency(
  unit: MoneyUnit | string,
  previous?: MoneyUnit | string,
) {
  const current = typeof unit === "string" ? { currency: unit } : unit;
  const saved =
    typeof previous === "string" ? { currency: previous } : previous;
  if (
    saved &&
    (current.currency !== saved.currency ||
      (current.minorPerUnit ?? 100) !== (saved.minorPerUnit ?? 100))
  )
    throw Error("The project currency cannot be changed.");
  if (!saved) currencyScale(current.currency);
}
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
  // Only fully autonomous work may proceed after the staffed start.
  autonomousAfterStart: z.boolean().optional(),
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
  absence: z
    .object({
      resource: z.string(),
      days: z.number().int().positive().max(3650),
      coverOption: z.string(),
    })
    .optional(),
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
export const governanceFields = {
  need: ["Business need", "Justification"],
  objectives: ["Measurable objectives", "Objectifs mesurables"],
  scope: ["In scope", "Périmètre inclus"],
  exclusions: ["Exclusions", "Exclusions"],
  deliverables: ["Deliverables", "Livrables"],
  milestones: [
    "Milestone activity IDs (comma-separated)",
    "Identifiants des jalons (séparés par des virgules)",
  ],
  sponsor: ["Sponsor", "Commanditaire"],
  manager: ["Project manager", "Chef de projet"],
  authority: ["Delegated authority", "Autorité déléguée"],
  stakeholders: ["Stakeholders and roles", "Parties prenantes et rôles"],
  risks: ["Known risks", "Risques connus"],
  owner: ["Document owner", "Responsable du document"],
  revision: ["Document revision", "Révision du document"],
  approver: ["Requested approver", "Approbateur sollicité"],
} as const;
export type Governance = Partial<Record<keyof typeof governanceFields, string>>;
export const followUpSchema = z.object({
  role: z.string().trim().max(120),
  due: z.number().int().min(0).max(10000).optional(),
  status: z.enum(["open", "progress", "closed"]),
  response: z.string().trim().max(1000),
});
export type FollowUp = z.infer<typeof followUpSchema>;
export const caseSchema = z.object({
  governance: z
    .object(
      Object.fromEntries(
        Object.keys(governanceFields).map((k) => [
          k,
          z.string().trim().max(2000).optional(),
        ]),
      ),
    )
    .optional(),
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  description: z.string().default(""),
  sector: z.string().default("Custom project"),
  currency: z.string().regex(/^[A-Z]{3}$/),
  // Absent on legacy documents. Their *Cents fields always store hundredths.
  minorPerUnit: z.number().int().positive().optional(),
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
export const availabilitySchema = z.object({
  resource: z.string().min(1),
  start: z.number().int().min(1).max(9999),
  returnDay: z.number().int().max(10000).nullable(),
  seats: z.number().int().positive(),
  reason: z.enum(["absence", "training", "remote", "break"]),
  cover: z.boolean(),
  policy: z.enum(["pause", "continue"]),
  eventId: z.string().optional(),
});
export type Availability = z.infer<typeof availabilitySchema>;

export function milestoneIds(project: ProjectCase) {
  return new Set(
    (project.governance?.milestones ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}
export function validateCase(value: unknown): ProjectCase {
  const project = caseSchema.parse(value);
  if (
    project.minorPerUnit !== undefined &&
    project.minorPerUnit !== currencyScale(project.currency)
  )
    throw Error("Invalid currency scale.");
  for (const id of milestoneIds(project))
    if (!project.tasks.some((t) => t.id === id))
      throw Error("Unknown milestone activity: " + id);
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
    if (
      event.absence &&
      (!resourceIds.has(event.absence.resource) ||
        !event.options.some((o) => o.id === event.absence!.coverOption))
    )
      throw Error("Invalid absence resource or replacement.");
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
  pausedDays?: number[];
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
  interval?: Availability;
  messageId?:
    | "availability.set"
    | "availability.return"
    | "plan.priority"
    | "plan.defer"
    | "plan.reserve"
    | "approval"
    | "effect.note";
  parameters?: Record<string, string | number>;
  affectedTasks?: string[];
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
  followUps?: Record<string, FollowUp>;
  availability?: Availability[];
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
  /** Checks reached in play, including those that required no rework. */
  observedRisks?: string[];
  deferredEffects: {
    taskId: string;
    effects: Effects;
    message: string;
    eventId: string;
  }[];
}
