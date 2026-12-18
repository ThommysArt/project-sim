import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema";
import {
  createRun,
  teachingCases,
  type RunState,
} from "../../packages/core/src/index";

const modules = import.meta.glob("../../convex/**/*.{ts,js}");
const start = { caseId: "sensor-prototype", startDate: "2026-11-25", seed: 42 };
const guestKey = "a".repeat(64);

function setup() {
  const backend = convexTest(schema, modules);
  return {
    backend,
    assessor: backend.withIdentity({
      subject: "assessor",
      issuer: "https://aspen.test",
    }),
    student: backend.withIdentity({
      subject: "student",
      issuer: "https://aspen.test",
    }),
  };
}

describe("hosted workspaces", () => {
  it("keeps follow-ups scoped to the owner's evidence and revision", async () => {
    const { assessor, student } = setup();
    const id = await assessor.mutation(api.projects.startRun, start);
    const pending = await assessor.mutation(api.projects.advance, {
      id,
      expectedVersion: 0,
      targetDay: 100,
    });
    const target = String(pending.log.length - 1);
    const args = {
      id,
      expectedVersion: pending.version,
      action: {
        kind: "followUp" as const,
        target,
        followUp: {
          role: "Buyer",
          status: "open" as const,
          due: 3,
          response: "Review alternatives",
        },
      },
    };
    await expect(student.mutation(api.projects.plan, args)).rejects.toThrow(
      "Run not found",
    );
    const saved = await assessor.mutation(api.projects.plan, args);
    expect(saved.followUps?.[target]).toEqual(args.action.followUp);
    expect(saved.pendingEventId).toBe(pending.pendingEventId);
    expect(saved.log).toEqual(pending.log);
    await expect(assessor.mutation(api.projects.plan, args)).rejects.toThrow(
      "This run changed",
    );
  });
  it("applies planning changes only to the owner's current run version", async () => {
    const { assessor, student } = setup();
    const id = await assessor.mutation(api.projects.startRun, start);
    const args = {
      id,
      expectedVersion: 0,
      action: { kind: "priority" as const, target: "E" },
    };
    await expect(student.mutation(api.projects.plan, args)).rejects.toThrow(
      "Run not found",
    );
    const result = await assessor.mutation(api.projects.plan, args);
    expect(result.priorityId).toBe("E");
    expect(result.log.at(-1)?.impact).toMatchObject({ before: 20, after: 23 });
    await expect(assessor.mutation(api.projects.plan, args)).rejects.toThrow(
      "This run changed",
    );
  });
  it("requires a verified account and scopes case and run operations to it", async () => {
    const { backend, assessor, student } = setup();
    const document = { ...teachingCases[0]!, id: "reviewed-schedule" };
    await expect(backend.query(api.projects.library, {})).rejects.toThrow(
      "Sign in",
    );
    await expect(
      backend.mutation(api.projects.saveCase, { document }),
    ).rejects.toThrow("Sign in");
    await expect(
      backend.mutation(api.projects.startRun, start),
    ).rejects.toThrow("Sign in");
    await expect(
      backend.mutation(api.projects.claimGuestWorkspace, { guestKey }),
    ).rejects.toThrow("Sign in");

    await assessor.mutation(api.projects.saveCase, { document });
    expect(await student.query(api.projects.library, {})).toHaveLength(0);
    await expect(
      student.mutation(api.projects.startRun, {
        ...start,
        caseId: document.id,
      }),
    ).rejects.toThrow("Project case not found");
    const id = await assessor.mutation(api.projects.startRun, {
      ...start,
      caseId: document.id,
    });
    await expect(backend.query(api.projects.runs, {})).rejects.toThrow(
      "Sign in",
    );
    await expect(backend.query(api.projects.run, { id })).rejects.toThrow(
      "Sign in",
    );
    expect(await student.query(api.projects.runs, {})).toHaveLength(0);
    expect(await student.query(api.projects.run, { id })).toBeNull();

    const advance = { id, expectedVersion: 0, targetDay: 1000 };
    const decide = {
      id,
      expectedVersion: 0,
      eventId: "supplier-delay",
      optionId: "expedite",
    };
    await expect(
      backend.mutation(api.projects.advance, advance),
    ).rejects.toThrow("Sign in");
    await expect(backend.mutation(api.projects.decide, decide)).rejects.toThrow(
      "Sign in",
    );
    await expect(backend.mutation(api.projects.replay, { id })).rejects.toThrow(
      "Sign in",
    );
    await expect(
      student.mutation(api.projects.advance, advance),
    ).rejects.toThrow("Run not found");
    await expect(student.mutation(api.projects.decide, decide)).rejects.toThrow(
      "Run not found",
    );
    await expect(student.mutation(api.projects.replay, { id })).rejects.toThrow(
      "Run not found",
    );
  });

  it("rejects stale changes and retains the original case for replay", async () => {
    const { assessor } = setup();
    const id = await assessor.mutation(api.projects.startRun, start);
    const advance = { id, expectedVersion: 0, targetDay: 1000 };
    const stopped = await assessor.mutation(api.projects.advance, advance);
    expect(stopped.day).toBe(2);
    expect(stopped.pendingEventId).toBe("supplier-delay");
    await expect(
      assessor.mutation(api.projects.advance, advance),
    ).rejects.toThrow("This run changed");

    const decide = {
      id,
      expectedVersion: stopped.version,
      eventId: "supplier-delay",
      optionId: "expedite",
    };
    const chosen = await assessor.mutation(api.projects.decide, decide);
    await expect(
      assessor.mutation(api.projects.decide, decide),
    ).rejects.toThrow("This run changed");
    const answers: Record<string, string> = {
      "calibration-drift": "rework",
      "client-handover": "overtime",
    };
    let version = chosen.version;
    let finished: RunState | undefined;
    for (let i = 0; i < 10; i++) {
      const next = await assessor.mutation(api.projects.advance, {
        id,
        expectedVersion: version,
        targetDay: 1000,
      });
      version = next.version;
      if (next.status === "completed") {
        finished = next;
        break;
      }
      if (!next.pendingEventId)
        throw new Error("Run stalled without a decision");
      const decided = await assessor.mutation(api.projects.decide, {
        id,
        expectedVersion: version,
        eventId: next.pendingEventId,
        optionId: answers[next.pendingEventId] ?? "wait",
      });
      version = decided.version;
    }
    expect(finished?.day).toBe(21);
    expect(finished?.spentCents).toBe(1010000);
    expect(finished).toBeDefined();
    const replayId = await assessor.mutation(api.projects.replay, { id });
    const replay = await assessor.query(api.projects.run, { id: replayId });
    expect(replay?.state.seed).toBe(42);
    expect(replay?.state.day).toBe(0);
    expect(replay?.state.original).toEqual(finished!.original);
  });

  it("moves prior cases and their runs once, leaving draft evidence and run IDs intact", async () => {
    const { backend, assessor, student } = setup();
    const document = { ...teachingCases[0]!, id: "guest-case" };
    const state = createRun(document, start.startDate, start.seed);
    const id = await backend.run(async ({ db }) => {
      await db.insert("cases", { owner: guestKey, document, updatedAt: 1 });
      await db.insert("imports", {
        owner: guestKey,
        draft: { evidence: "synthetic" },
        createdAt: 1,
      });
      return db.insert("runs", {
        owner: guestKey,
        title: document.title,
        caseId: document.id,
        state,
        createdAt: 1,
        updatedAt: 1,
      });
    });

    await student.mutation(api.projects.saveCase, { document });
    await expect(
      student.mutation(api.projects.claimGuestWorkspace, { guestKey }),
    ).rejects.toThrow("already exists");
    expect(await student.query(api.projects.run, { id })).toBeNull();
    await expect(
      assessor.mutation(api.projects.claimGuestWorkspace, { guestKey }),
    ).resolves.toEqual({ cases: 1, runs: 1 });
    expect((await assessor.query(api.projects.run, { id }))?.state).toEqual(
      state,
    );
    await expect(
      student.mutation(api.projects.claimGuestWorkspace, { guestKey }),
    ).resolves.toEqual({ cases: 0, runs: 0 });
    expect(await student.query(api.projects.run, { id })).toBeNull();
    await backend.run(async ({ db }) => {
      expect((await db.query("imports").collect())[0]?.owner).toBe(guestKey);
    });
  });
});

it("persists the return review, protects its revision and replays confirmed availability", async () => {
  const { assessor, student } = setup();
  const id = await assessor.mutation(api.projects.startRun, start);
  const planned = await assessor.mutation(api.projects.plan, {
    id,
    expectedVersion: 0,
    action: {
      kind: "availability",
      target: "Analyst",
      interval: {
        resource: "Analyst",
        start: 1,
        returnDay: null,
        reason: "training",
        seats: 1,
        policy: "pause",
        cover: false,
      },
    },
  });
  const held = await assessor.mutation(api.projects.advance, {
    id,
    expectedVersion: planned.version,
    targetDay: 100,
  });
  expect(held.day).toBe(1);
  const confirm = {
    id,
    expectedVersion: held.version,
    action: { kind: "return" as const, target: "Analyst" },
  };
  await expect(student.mutation(api.projects.plan, confirm)).rejects.toThrow(
    "Run not found",
  );
  const confirmed = await assessor.mutation(api.projects.plan, confirm);
  await expect(assessor.mutation(api.projects.plan, confirm)).rejects.toThrow(
    "This run changed",
  );
  expect(confirmed.log[0].interval?.returnDay).toBeNull();
  expect(confirmed.log.at(-1)?.interval?.returnDay).toBe(2);
  const replay = await assessor.mutation(api.projects.replay, { id });
  const next = await assessor.mutation(api.projects.advance, {
    id: replay,
    expectedVersion: 0,
    targetDay: 100,
  });
  expect(next.day).toBe(3);
  expect(next.pendingEventId).toBe("supplier-delay");
  expect(next.availability).toEqual(confirmed.availability);
});

it("rejects scale changes on an existing case and preserves three-place costs in a hosted replay", async () => {
  const { assessor } = setup();
  const document = {
    id: "precision",
    title: "Three places",
    currency: "KWD",
    minorPerUnit: 1000,
    deadlineDays: 3,
    budgetCents: 20001,
    overheadCents: 1,
    resources: [],
    tasks: [{ id: "A", name: "Build", duration: 3, costCents: 12345 }],
  };
  await assessor.mutation(api.projects.saveCase, { document });
  const { minorPerUnit, ...legacy } = document;
  await expect(
    assessor.mutation(api.projects.saveCase, { document: legacy }),
  ).rejects.toThrow("cannot be changed");
  const id = await assessor.mutation(api.projects.startRun, {
    ...start,
    caseId: document.id,
  });
  const finished = await assessor.mutation(api.projects.advance, {
    id,
    expectedVersion: 0,
    targetDay: 20,
  });
  expect(finished.spentCents).toBe(12348);
  const replay = await assessor.mutation(api.projects.replay, { id });
  const saved = await assessor.query(api.projects.run, { id: replay });
  expect(saved?.state.project.minorPerUnit).toBe(minorPerUnit);
});

it("keeps the original budget when replaying a pre-rebalance sensor run", async () => {
  const { backend, assessor } = setup();
  const id = await assessor.mutation(api.projects.startRun, start);
  const fresh = await assessor.query(api.projects.run, { id });
  expect(fresh?.state.project.budgetCents).toBe(940000);
  const historic = createRun(
    { ...fresh!.state.original, budgetCents: 1100000 },
    start.startDate,
    start.seed,
  );
  await backend.run(async (ctx) => {
    await ctx.db.patch(id, { state: historic });
  });
  const replayId = await assessor.mutation(api.projects.replay, { id });
  const replay = await assessor.query(api.projects.run, { id: replayId });
  expect(replay?.state.original.budgetCents).toBe(1100000);
  expect(replay?.state.project.budgetCents).toBe(1100000);
});
