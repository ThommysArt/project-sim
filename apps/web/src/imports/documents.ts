import type { ImportDraft } from "@aspen/core";
import { groupCells, grid } from "./tables";
import { scan, inference } from "./inference";
import type { Cell } from "./ocr";

export async function documents(file: File, draft: ImportDraft, ai: boolean) {
  const pages: { page: number; text: string; cells?: Cell[] }[] = [];
  draft.metadata.pages = pages;
  let limited = false;
  async function process(
    page: number,
    rows: string[][],
    ocr?: Awaited<ReturnType<typeof scan>>,
  ) {
    if (ocr) rows = groupCells(ocr.cells);
    pages.push({
      page,
      text: rows.map((row) => row.join("\t")).join("\n"),
      cells: ocr?.cells,
    });
    if (!ai) return;
    if (rows.length > 120 || ocr?.limited) limited = true;
    const lines = rows.slice(0, 120),
      before = draft.tasks.length;
    grid(draft, lines, page);
    if (before === draft.tasks.length) {
      const text = lines.map((row) => row.join(" ")).join("\n");
      draft.tasks.push(...(await inference().activities(text, page)));
    }
  }
  if (draft.source.format !== "pdf") {
    if (!ai) throw Error("Enable local extraction before choosing an image.");
    const ocr = await scan(file);
    draft.metadata.ocr_lines = ocr.cells;
    await process(1, [], ocr);
  } else {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const job = pdf.getDocument({
      data: await file.arrayBuffer(),
      useSystemFonts: true,
    });
    try {
      const doc = await job.promise;
      if (doc.numPages > 20) limited = true;
      for (let number = 1; number <= Math.min(20, doc.numPages); number++) {
        const page = await doc.getPage(number);
        const content = await page.getTextContent();
        const lines: string[][] = [];
        let row: string[] = [],
          lastEnd = 0,
          lastY = 0;
        for (const item of content.items) {
          if (!("str" in item)) continue;
          const x = item.transform[4],
            y = item.transform[5];
          if (
            row.length &&
            Math.abs(y - lastY) > Math.max(3, item.height / 2)
          ) {
            lines.push(row);
            row = [];
          }
          if (item.str.trim()) {
            if (!row.length || x - lastEnd > item.height * 0.8)
              row.push(item.str);
            else row[row.length - 1] += (x - lastEnd > 1 ? " " : "") + item.str;
            lastEnd = x + item.width;
            lastY = y;
          }
          if (item.hasEOL && row.length) {
            lines.push(row);
            row = [];
          }
        }
        if (row.length) lines.push(row);
        if (!lines.length && ai) {
          const original = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: 1800 / Math.max(original.width, original.height),
          });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvas, viewport }).promise;
          await process(number, [], await scan(canvas));
        } else await process(number, lines);
        page.cleanup();
      }
    } finally {
      await job.destroy();
    }
  }
  if (limited)
    draft.issues.push({
      field: "limits",
      message:
        "Limited to 20 pages, 120 lines and 1,200 detected regions per page.",
    });
  draft.issues.push({
    field: "review",
    message: ai
      ? "Verify proposed names, dates, digits and row boundaries. Missing values require review."
      : "Native text only. Enable local extraction for activity proposals and scanned pages.",
  });
}
