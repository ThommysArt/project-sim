import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema";
import { createRun, teachingCases } from "../../packages/core/src/index";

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
    const finished = await assessor.mutation(api.projects.advance, {
      ...advance,
      expectedVersion: chosen.version,
    });
    expect(finished.day).toBe(18);
    expect(finished.spentCents).toBe(740000);
    const replayId = await assessor.mutation(api.projects.replay, { id });
    const replay = await assessor.query(api.projects.run, { id: replayId });
    expect(replay?.state.seed).toBe(42);
    expect(replay?.state.day).toBe(0);
    expect(replay?.state.original).toEqual(finished.original);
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
