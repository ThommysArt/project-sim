import { money } from "./engine";
import {
  linkLabel,
  type Effects,
  type ProjectCase,
  type ProjectEvent,
} from "./model";

const days = (n: number) => `working day${Math.abs(n) === 1 ? "" : "s"}`;
const signed = (value: number) => `${value > 0 ? "+" : ""}${value}`;

// Render the rules themselves: prose cannot hide a task change or payment.
export function effectSummary(
  project: ProjectCase,
  effects: Effects,
): string[] {
  const taskName = (id: string) =>
    [...project.tasks, ...effects.addTasks].find((t) => t.id === id)?.name ??
    id;
  const lines: string[] = [];
  if (effects.immediateCostCents)
    lines.push(
      `Direct payment: ${money(effects.immediateCostCents, project.currency)}.`,
    );
  for (const change of effects.taskChanges) {
    const changes: string[] = [];
    if (change.durationDelta)
      changes.push(
        `${signed(change.durationDelta)} ${days(change.durationDelta)} of activity duration`,
      );
    if (change.costDeltaCents)
      changes.push(
        `${change.costDeltaCents > 0 ? "+" : ""}${money(change.costDeltaCents, project.currency)} activity allocation`,
      );
    if (change.waitDays)
      changes.push(
        `cannot start before ${change.waitDays} ${days(change.waitDays)} after the next project day (or its existing release date, if later)`,
      );
    if (change.predecessors)
      changes.push(
        `dependencies replaced by ${change.predecessors.map((link) => linkLabel(link, taskName(link.id))).join(", ") || "none"}`,
      );
    if (changes.length)
      lines.push(`${taskName(change.taskId)}: ${changes.join("; ")}.`);
  }
  for (const task of effects.addTasks)
    lines.push(
      `New activity: ${task.name}, ${task.duration} ${days(task.duration)}, ${money(task.costCents, project.currency)}, resources: ${task.resources.join(", ") || "none"}, after ${task.predecessors.map((link) => linkLabel(link, taskName(link.id))).join(", ") || "no predecessors"}${task.notBeforeDate ? `, earliest date ${task.notBeforeDate}` : ""}.`,
    );
  if (effects.escapedDefects)
    lines.push(
      `${signed(effects.escapedDefects)} recorded escaped defect${effects.escapedDefects === 1 ? "" : "s"}.`,
    );
  if (effects.acceptanceChange)
    lines.push(
      `Acceptance concession — ${effects.acceptanceChange.approver}: ${effects.acceptanceChange.description}`,
    );
  if (effects.note) lines.push(effects.note);
  if (
    !effects.immediateCostCents &&
    !effects.addTasks.length &&
    !effects.taskChanges.some((c) => c.costDeltaCents)
  ) {
    lines.push("No direct cost change.");
  }
  return lines;
}

export function decisionSummary(
  project: ProjectCase,
  option: ProjectEvent["options"][number],
) {
  return {
    immediate: effectSummary(project, option.effects),
    risk: option.risk
      ? {
          probability: `${Number((option.risk.probability * 100).toFixed(2))}%`,
          timing: option.risk.atTaskId
            ? `Before ${(project.tasks.find((t) => t.id === option.risk!.atTaskId) ?? option.effects.addTasks.find((t) => t.id === option.risk!.atTaskId))?.name ?? option.risk.atTaskId} starts`
            : "When this decision is applied",
          effects: effectSummary(project, option.risk.effects),
        }
      : null,
  };
}
