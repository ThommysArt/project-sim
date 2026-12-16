import { expect, test } from "vitest";
import {
  newOffice,
  officeReducer,
  productivity,
  crises,
  type Office,
} from "./crises";
function tick(s: Office, n: number) {
  for (let i = 0; i < n; i++) s = officeReducer(s, { type: "tick" });
  return s;
}
test("every shift has four distinct rooms and can be completed without cash", () => {
  let s = newOffice();
  s.cash = 0;
  for (let shift = 0; shift < 3; shift++) {
    s = officeReducer(s, { type: "start" });
    expect(new Set(s.active.map((c) => crises[c.id].zone)).size).toBe(4);
    expect(officeReducer(s, { type: "start" })).toBe(s);
    for (const { id } of s.active) {
      const choice = crises[id].choices.findIndex((o) => o.cash >= 0);
      expect(choice).toBeGreaterThanOrEqual(0);
      const action = { type: "respond", id, choice } as const;
      for (let i = 0; i < crises[id].choices[choice].steps; i++)
        s = officeReducer(s, action);
      expect(officeReducer(s, action)).toBe(s);
      expect(s.responses[id].choice).toBe(choice);
    }
    expect(s.active).toHaveLength(0);
  }
  expect(s.finished).toEqual(crises.map((_, i) => i));
});
test("work, advice and purchases have consequences and cannot pay out twice", () => {
  const start = officeReducer(newOffice(), { type: "start" });
  expect(productivity(start)).toBe(10);
  expect(tick(start, 10).cash).toBe(start.cash + 5);
  const fixed = officeReducer(start, { type: "respond", id: 0, choice: 0 });
  expect(productivity(fixed)).toBe(80);
  const talk = { type: "talk", name: "Nico" } as const;
  const advised = officeReducer(fixed, talk);
  expect(officeReducer(advised, talk)).toEqual(advised);
  expect(advised.trust).toBe(fixed.trust + 2);
  const buy = { type: "shop", item: "hire" } as const;
  const hired = officeReducer(advised, buy);
  expect(hired.active[0].remaining).toBe(advised.active[0].remaining + 30);
  expect(officeReducer(hired, buy)).toBe(hired);
  const bonus = officeReducer(hired, { type: "project", done: 5 });
  expect(officeReducer(bonus, { type: "project", done: 5 })).toBe(bonus);
  expect(bonus.cash).toBe(hired.cash + 500);
});
test("overdue penalties apply once and an unfinished delivery survives saving", () => {
  const start = officeReducer(newOffice(), { type: "start" });
  const deliver = { type: "respond", id: 2, choice: 0 } as const;
  const first = officeReducer(start, deliver);
  const saved = JSON.parse(JSON.stringify(first)) as Office;
  expect(officeReducer(saved, { ...deliver, choice: 1 })).toBe(saved);
  const late = tick(saved, 45);
  expect(late.trust).toBe(start.trust - 10);
  expect(late.active[2].expired).toBe(true);
  expect(tick(late, 4).cash).toBe(late.cash);
  const resolved = officeReducer(officeReducer(late, deliver), deliver);
  expect(resolved.active).toHaveLength(3);
  expect(resolved.gems).toBe(start.gems + 5);
});

test("delivery fees are collected once and a later penalty cannot block completion", () => {
  let office = officeReducer(
    { ...newOffice(), shift: 2, cash: 480 },
    { type: "start" },
  );
  const pizza = { type: "respond", id: 11, choice: 0 } as const;
  office = officeReducer(office, pizza);
  expect(office.cash).toBe(0);
  for (let i = 0; i < 3; i++) office = officeReducer(office, pizza);
  expect(office.responses[11]).toEqual({ choice: 0, reward: 25 });
  expect(office.cash).toBe(0);
});
test("a speed boost covers all six paydays", () => {
  const boosted = officeReducer(newOffice(), { type: "shop", item: "boost" });
  expect(tick(boosted, 60).cash).toBe(boosted.cash + 600);
});
