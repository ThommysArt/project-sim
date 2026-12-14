import type { ImportDraft } from "@aspen/core";
import { structured } from "./structured";
export async function importProject(file: File, sheet: string, ai: boolean) {
  if (file.size > 25 * 1024 * 1024) throw Error("Files are limited to 25 MiB.");
  const format = file.name.split(".").pop()!.toLowerCase();
  const data = await file.arrayBuffer();
  const sha256 = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  const draft: ImportDraft = {
    schema_version: "0.1",
    status: "draft_requires_review",
    source: { filename: file.name, format, sha256 },
    tasks: [],
    metadata: {},
    issues: [],
    notes: [],
  };
  if (["png", "jpeg", "jpg", "webp", "pdf"].includes(format)) {
    const { documents } = await import("./documents");
    await documents(file, draft, ai);
  } else await structured(draft, new Uint8Array(data), sheet);
  const ids = new Set<string>();
  for (const { fields, source } of draft.tasks) {
    for (const field of ["id", "name"])
      if (!String(fields[field] ?? "").trim())
        draft.issues.push({
          field,
          source,
          message: "Missing value. Review required.",
        });
    const id = String(fields.id ?? "");
    if (id && ids.has(id))
      draft.issues.push({
        field: "id",
        source,
        message: "Duplicate task ID: " + id,
      });
    ids.add(id);
  }
  return draft;
}
