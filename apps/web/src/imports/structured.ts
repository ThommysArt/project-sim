import { parseJson } from "./json";
import type { ImportDraft } from "@aspen/core";
import { grid, normalizeReferences, record } from "./tables";

function schedule(draft: ImportDraft, data: Uint8Array) {
  let offset = 0;
  if (draft.source.format === "pod") {
    const marker = new TextEncoder().encode(
      "@@@@@@@@@@ProjectLibreSeparator_MSXML@@@@@@@@@@",
    );
    const pos = data.findIndex(
      (byte, i) =>
        byte === marker[0] && marker.every((v, n) => data[i + n] === v),
    );
    if (pos < 0)
      throw Error(
        "No embedded ProjectLibre schedule. Export Microsoft Project XML.",
      );
    offset = pos + marker.length;
  }
  const xml = new TextDecoder("utf-8", { fatal: true })
    .decode(data.subarray(offset))
    .trimStart();
  if (/<!DOCTYPE|<!ENTITY/i.test(xml))
    throw Error("XML document types and entities are unsupported.");
  const root = new DOMParser().parseFromString(
    xml,
    "application/xml",
  ).documentElement;
  if (
    root.localName !== "Project" ||
    root.namespaceURI !== "http://schemas.microsoft.com/project"
  )
    throw Error("Expected Microsoft Project XML.");
  function children(node: Element) {
    const result: Record<string, unknown[]> = Object.create(null);
    for (const child of node.children)
      (result[child.localName] ??= []).push(
        child.childElementCount ? children(child) : child.textContent,
      );
    return result;
  }
  const { Tasks, ...metadata } = children(root);
  draft.metadata = Object.fromEntries(
    Object.entries(metadata).map(([k, v]) => [k, v[0]]),
  );
  const tasks =
    (Tasks?.[0] as { Task?: Record<string, unknown[]>[] })?.Task ?? [];
  for (const raw of tasks) {
    const fields: Record<string, unknown> = {
      predecessors: raw.PredecessorLink ?? [],
    };
    for (const [field, key] of Object.entries({
      id: "UID",
      name: "Name",
      duration: "Duration",
      cost: "Cost",
      summary: "Summary",
      milestone: "Milestone",
      start: "Start",
      finish: "Finish",
      calendar_id: "CalendarUID",
    }))
      fields[field] = raw[key]?.[0];
    draft.tasks.push({
      raw,
      fields,
      source: { xml_path: "Tasks/Task[UID=" + fields.id + "]" },
    });
  }
}
export async function structured(
  draft: ImportDraft,
  data: Uint8Array,
  sheet: string,
) {
  const { format } = draft.source;
  const text = () => new TextDecoder("utf-8", { fatal: true }).decode(data);
  if (format === "xml" || format === "pod") return schedule(draft, data);
  if (format === "json") {
    const obj = parseJson(text());
    const tasks = Array.isArray(obj) ? obj : obj?.tasks;
    if (
      !Array.isArray(tasks) ||
      tasks.some((r) => !r || typeof r !== "object" || Array.isArray(r))
    )
      throw Error("Expected an array of task objects.");
    if (!Array.isArray(obj)) {
      const { tasks, ...metadata } = obj;
      draft.metadata = metadata;
    }
    tasks.forEach((row, i) =>
      record(draft, row, {
        json_pointer: (Array.isArray(obj) ? "/" : "/tasks/") + i,
      }),
    );
    normalizeReferences(draft);
  } else if (format === "csv") {
    const { default: csv } = await import("papaparse");
    const result = csv.parse<string[]>(text(), {
      skipEmptyLines: true,
      delimitersToGuess: [",", ";", "\t"],
    });
    const error = result.errors.find((e) => e.type !== "Delimiter");
    if (error) throw Error(error.message);
    grid(draft, result.data);
    normalizeReferences(draft);
  } else if (format === "xls" || format === "xlsx") {
    const xlsx = await import("@e965/xlsx");
    const book = xlsx.read(data, { cellDates: true, cellFormula: true });
    const selected =
      sheet || (book.SheetNames.length === 1 ? book.SheetNames[0] : "");
    if (!book.SheetNames.includes(selected))
      throw Error("Choose a worksheet: " + book.SheetNames.join(", "));
    const tab = book.Sheets[selected];
    draft.metadata = { sheet_names: book.SheetNames, selected_sheet: selected };
    if (!tab["!ref"]) throw Error("Empty worksheet.");
    const range = xlsx.utils.decode_range(tab["!ref"]);
    if ((range.e.r + 1) * (range.e.c + 1) > 1000000)
      throw Error("Select a smaller worksheet (up to one million cells).");
    const rows: unknown[][] = [];
    let formulas = false;
    for (let r = 0; r <= range.e.r; r++) {
      const row = [];
      for (let c = 0; c <= range.e.c; c++) {
        const cell = tab[xlsx.utils.encode_cell({ r, c })];
        if (cell?.f) {
          formulas = true;
          row.push("=" + cell.f);
        } else
          row.push(
            cell?.v instanceof Date ? cell.v.toISOString() : (cell?.v ?? null),
          );
      }
      rows.push(row);
    }
    if (formulas)
      draft.issues.push({
        field: "formulas",
        message: "Review formula text. Formulas have not been evaluated.",
      });
    grid(draft, rows);
    normalizeReferences(draft);
  } else throw Error("Unsupported project file type.");
}
