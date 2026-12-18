import type { Governance, ImportDraft } from "@aspen/core";

// Only use labelled text. Keep the full pages available for review.
export function charterFields(draft: ImportDraft): Governance {
  const result: Governance = {};
  const pages = draft.metadata.pages;
  if (!Array.isArray(pages)) return result;
  const headings: Record<string, keyof Governance> = {
    "business need": "need",
    "the problem": "need",
    objectives: "objectives",
    "measurable objectives": "objectives",
    "in scope": "scope",
    "out of scope": "exclusions",
    exclusions: "exclusions",
    deliverables: "deliverables",
    threats: "risks",
    "known risks": "risks",
    stakeholders: "stakeholders",
    authority: "authority",
  };
  for (const page of pages) {
    let section: keyof Governance | undefined;
    for (const raw of page.text.split("\n")) {
      const line = raw.trim();
      if (!line || /\.{4,}|\|\s*Page \d+$/i.test(line)) continue;
      const manager = line.match(/^([^\t]+)\tProject Manager$/i);
      if (manager) result.manager ??= manager[1].slice(0, 2000);
      const label = line.match(/^(?:project )?(sponsor|manager)\s*:\s*(.+)$/i);
      if (label) {
        result[label[1].toLowerCase() === "sponsor" ? "sponsor" : "manager"] ??=
          label[2].slice(0, 2000);
        continue;
      }
      const heading = line.replace(/^\d+(?:\.\d+)*\.?\s+/, "").toLowerCase();
      const key = heading.startsWith("out of scope for ")
        ? "exclusions"
        : Object.hasOwn(headings, heading)
          ? headings[heading]
          : undefined;
      if (key || line.toLowerCase() !== heading) {
        section = key;
      } else if (section) {
        result[section] = [result[section], line]
          .filter(Boolean)
          .join("\n")
          .slice(0, 2000);
      }
    }
  }
  return result;
}
