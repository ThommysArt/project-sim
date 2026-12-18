import { expect, it } from "vitest";
import Papa from "papaparse";
import {
  advanceRun,
  createRun,
  currencies,
  currencyScale,
  draftCurrency,
  draftRows,
  minorUnits,
  money,
  projectFromRows,
  validateCase,
  type ImportDraft,
} from "../../packages/core/src";
import { regions } from "../../apps/web/src/locale";
import {
  archive,
  historyCsv,
  markdown,
  snapshot,
} from "../../apps/web/src/reporting";

it("round-trips every available currency through entry, simulation and localized exports", () => {
  expect(currencies.length).toBeGreaterThan(150);
  for (const code of Object.values(regions)) expect(currencies).toContain(code);
  for (const currency of currencies) {
    const scale = currencyScale(currency);
    const amount = 123 * scale + 1;
    const project = projectFromRows(
      [
        {
          id: "A",
          name: "Test",
          duration: "3",
          cost: String(amount / scale),
          predecessors: "",
          resources: "",
          room: "Open Space",
        },
      ],
      {
        id: "case",
        title: "Currency test",
        currency,
        description: "",
        budget: "200",
        deadline: "3",
      },
    );
    expect(project.budgetCents).toBe(200 * scale);
    const start = createRun(
      validateCase(JSON.parse(JSON.stringify(project))),
      "2028-02-29",
    );
    const dayOne = advanceRun(start, 1);
    expect(dayOne.spentCents).toBe(Math.floor(amount / 3));
    const finished = advanceRun(dayOne, 3);
    expect(finished.spentCents).toBe(amount);
    for (const [run, lang] of [
      [start, "en"],
      [finished, "fr"],
    ] as const) {
      const s = snapshot(run, "run", lang);
      const csv = Papa.parse<Record<string, string>>(historyCsv(s), {
        header: true,
      });
      expect(csv.errors).toEqual([]);
      expect(csv.data[0]).toMatchObject({
        currency,
        minor_per_unit: String(scale),
      });
      expect(JSON.parse(archive(s, run)).meta.minorPerUnit).toBe(scale);
      expect(markdown(s)).toContain(
        money(
          run === start ? 200 * scale : amount,
          project,
          lang === "en" ? "en-GB" : "fr-FR",
        ),
      );
    }
  }
}, 30000);

it.each([
  ["JPY", 1, 1.5, 2],
  ["XOF", 1, 1.5, 2],
  ["BRL", 100, 1.005, 101],
  ["KWD", 1000, 1.0005, 1001],
  ["CLF", 10000, 1.00005, 10001],
] as const)(
  "rounds signed %s ties away from zero",
  (code, scale, value, expected) => {
    expect(currencyScale(code)).toBe(scale);
    expect(minorUnits(value, scale)).toBe(expected);
    expect(minorUnits(-value, scale)).toBe(-expected);
  },
);
it("reads explicit currency data and refuses mixed denominations", () => {
  const draft: ImportDraft = {
    schema_version: "1",
    source: { filename: "a", sha256: "", format: "csv" },
    status: "review",
    issues: [],
    notes: [],
    metadata: {},
    tasks: [{ raw: {}, source: {}, fields: { cost: "KWD 12.345" } }],
  };
  expect(draftCurrency(draft)).toBe("KWD");
  expect(draftRows(draft)[0].cost).toBe("12.345");
  draft.metadata.CurrencyCode = "jpy";
  expect(() => draftCurrency(draft)).toThrow(/Multiple/);
  draft.tasks[0].fields.cost = "123";
  expect(draftCurrency(draft)).toBe("JPY");
});

it("formats explicit currency codes at native precision while preserving old case units", () => {
  expect(money(12345, "JPY", "en-GB")).toMatch(/JPY\s*12,345$/);
  expect(money(12345, { currency: "JPY" }, "en-GB")).toMatch(/JPY\s*123\.45$/);
  expect(money(12345, "KWD", "fr-FR")).toMatch(/12,345\s*KWD/);
});
