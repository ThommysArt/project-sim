import { expect, type Page } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
export async function inspectPrint(page: Page, heading: string, last: string) {
  const dialog = page.locator(".pm-document[open]");
  await expect(dialog).toContainText(heading);
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true });
  await page.emulateMedia({ media: "screen" });
  const job = getDocument({ data: new Uint8Array(pdf), useSystemFonts: true });
  const doc = await job.promise;
  let content = "";
  for (let n = 1; n <= doc.numPages; n++) {
    const p = await doc.getPage(n);
    const { width, height } = p.getViewport({ scale: 1 });
    expect(width).toBeCloseTo(595, -1);
    const items = (await p.getTextContent()).items.filter(
      (x) => "str" in x && x.str.trim(),
    );
    expect(items.length).toBeGreaterThan(3);
    for (const item of items)
      if ("str" in item) {
        expect(item.transform[4] + item.width).toBeLessThan(width + 1);
        expect(item.transform[5]).toBeGreaterThan(0);
        expect(item.transform[5]).toBeLessThan(height);
        content += item.str;
      }
  }
  await job.destroy();
  expect(content.replace(/\s/g, "")).toContain(heading.replace(/\s/g, ""));
  expect(content.replace(/\s/g, "")).toContain(last.replace(/\s/g, ""));
}
