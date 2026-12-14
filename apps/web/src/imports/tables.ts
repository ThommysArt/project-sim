import type { ImportDraft } from "@aspen/core";
import type { Cell } from "./ocr";
const aliases: Record<string, string> = {
  task_id: "id",
  uid: "id",
  task: "name",
  task_name: "name",
  activity: "name",
  activity_name: "name",
  duration_units: "duration_unit",
  start_date: "start",
  finish_date: "finish",
  end_date: "finish",
  planned_cost: "cost",
  dependencies: "predecessors",
  resource: "resources",
  resource_names: "resources",
};
const columns = new Set([
  "id",
  "name",
  "duration",
  "duration_unit",
  "start",
  "finish",
  "cost",
  "currency",
  "predecessors",
  "resources",
]);
function field(key: string) {
  const name = key
    .toLowerCase()
    .replace(/[():]/g, "")
    .trim()
    .replace(/[\s-]+/g, "_");
  return Object.hasOwn(aliases, name)
    ? aliases[name]
    : columns.has(name)
      ? name
      : "";
}
export function record(
  draft: ImportDraft,
  raw: Record<string, unknown>,
  source: Record<string, unknown>,
) {
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    const name = field(key);
    if (!name) continue;
    if (Object.hasOwn(fields, name)) {
      draft.issues.push({
        field: name,
        message: "Ambiguous columns. Review the source and enter this value.",
        source,
      });
      fields[name] = null;
    } else fields[name] = value;
  }
  draft.tasks.push({ source, raw, fields });
}
export function grid(draft: ImportDraft, rows: unknown[][], page?: number) {
  const start = page
    ? rows.findIndex((row) => {
        const names = row.map((v) => field(String(v))).filter(Boolean);
        return (
          names.includes("name") &&
          names.length >= 3 &&
          new Set(names).size === names.length
        );
      })
    : 0;
  if (start < 0 || !rows.length) return;
  const headers = rows[start].map((v) => String(v ?? "").trim());
  if (headers.some((h) => !h) || new Set(headers).size !== headers.length) {
    if (page) return;
    throw Error("Headers must be nonempty and unique.");
  }
  rows.slice(start + 1).forEach((row, i) => {
    if (row.every((v) => v == null || v === "")) return;
    if (row.length !== headers.length) {
      if (page) return;
      throw Error("Incorrect column count in row " + (i + start + 2));
    }
    if (page && !row[headers.findIndex((h) => field(h) === "name")]) return;
    record(draft, Object.fromEntries(headers.map((h, j) => [h, row[j]])), {
      row: i + start + 2,
      ...(page ? { page, method: "table_geometry" } : {}),
    });
  });
}
export function groupCells(cells: Cell[]) {
  const center = (c: Cell) => c.y + c.height / 2;
  const groups: Cell[][] = [];
  for (const cell of [...cells].sort((a, b) => center(a) - center(b))) {
    const last = groups.at(-1);
    if (
      last &&
      Math.abs(center(cell) - center(last[0])) <=
        Math.max(5, last[0].height * 0.55)
    )
      last.push(cell);
    else groups.push([cell]);
  }
  return groups.map((row) => row.sort((a, b) => a.x - b.x).map((c) => c.text));
}
