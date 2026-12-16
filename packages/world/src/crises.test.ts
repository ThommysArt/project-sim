import { expect, test } from "vitest";
import {
  newOffice,
  restoreOffice,
  officeReducer,
  productivity,
  crises,
  type Office,
} from "./crises";
function tick(s: Office, n: number) {
  for (let i = 0; i < n; i++) s = officeReducer(s, { type: "tick" });
  return s;
}
test.each([1, 2, 4] as const)(
  "shifts of %i rotate through every incident",
  (count) => {
    const ids = [];
    for (let shift = 0; shift < crises.length / count; shift++) {
      const office = officeReducer(
        { ...newOffice(), shift },
        { type: "start", count },
      );
      expect(office.active).toHaveLength(count);
      ids.push(...office.active.map((c) => c.id));
    }
    expect(ids).toEqual(crises.map((_, i) => i));
  },
);
test("every shift has four distinct rooms and can be completed", () => {
  let s = newOffice();
  for (let shift = 0; shift < 3; shift++) {
    s = officeReducer(s, { type: "start" });
    expect(new Set(s.active.map((c) => crises[c.id].zone)).size).toBe(4);
    expect(officeReducer(s, { type: "start" })).toBe(s);
    for (const { id } of s.active) {
      const choice = 0;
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
test("advice and staff assignments only apply their effects once", () => {
  const start = officeReducer(newOffice(), { type: "start" });
  expect(productivity(start)).toBe(10);
  expect(tick(start, 10).morale).toBe(start.morale - 3);
  const fixed = officeReducer(start, { type: "respond", id: 0, choice: 0 });
  expect(productivity(fixed)).toBe(80);
  const talk = { type: "talk", name: "Nico" } as const;
  const advised = officeReducer(fixed, talk);
  expect(officeReducer(advised, talk)).toEqual(advised);
  expect(advised.trust).toBe(fixed.trust + 2);
  const assign = { type: "support", item: "hire" } as const;
  const hired = officeReducer(advised, assign);
  expect(hired.active[0].remaining).toBe(advised.active[0].remaining + 30);
  expect(officeReducer(hired, assign)).toBe(hired);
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
  expect(tick(late, 4).trust).toBe(late.trust);
  const resolved = officeReducer(officeReducer(late, deliver), deliver);
  expect(resolved.active).toHaveLength(3);
  expect(resolved.responses[2]).toEqual({ choice: 0 });
});

test("saved office shifts retain progress but drop fictional balances and rewards", () => {
  const prior = {
    ...officeReducer(newOffice(), { type: "start" }),
    cash: 14000,
    gems: 20,
    earnings: [50],
    boost: 10,
    milestones: 2,
    history: [
      "Project milestone bonus +$100",
      "Nico checked in. +2 trust · +5 gems",
      "Shift 1 started",
    ],
    responses: { 5: { choice: 2, reward: 25 } },
  };
  expect(restoreOffice(prior)).toEqual({
    ...officeReducer(newOffice(), { type: "start" }),
    responses: { 5: { choice: 2 } },
  });
});

test("support offsets losses during active shifts but cannot bypass a blocked sprint", () => {
  const desk = officeReducer(newOffice(), { type: "support", item: "desk" });
  expect(tick(desk, 10)).toBe(desk);
  expect(productivity(officeReducer(desk, { type: "start" }))).toBe(20);
  expect(
    productivity(officeReducer({ ...desk, shift: 2 }, { type: "start" })),
  ).toBe(0);
});
