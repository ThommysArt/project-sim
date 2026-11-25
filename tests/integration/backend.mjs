import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";

const url = readFileSync(".env.local", "utf8").match(
  /^VITE_CONVEX_URL=(\S+)/m,
)?.[1];
assert(url, "Start local Convex before running the backend integration check.");
const client = new ConvexHttpClient(url),
  owner = randomBytes(32).toString("hex"),
  otherOwner = randomBytes(32).toString("hex");
const id = await client.mutation(anyApi.projects.startRun, {
  owner,
  caseId: "sensor-prototype",
  startDate: "2026-11-25",
  seed: 42,
});
assert.equal(
  await client.query(anyApi.projects.run, { owner: otherOwner, id }),
  null,
  "A different workspace must not read this run.",
);
const stopped = await client.mutation(anyApi.projects.advance, {
  owner,
  id,
  expectedVersion: 0,
  targetDay: 1000,
});
assert.equal(stopped.day, 5);
assert.equal(stopped.pendingEventId, "supplier-delay");
await assert.rejects(
  client.mutation(anyApi.projects.advance, {
    owner,
    id,
    expectedVersion: 0,
    targetDay: 1000,
  }),
  /changed/,
  "A retry must not advance the same state twice.",
);
const chosen = await client.mutation(anyApi.projects.decide, {
  owner,
  id,
  expectedVersion: stopped.version,
  eventId: "supplier-delay",
  optionId: "expedite",
});
const finished = await client.mutation(anyApi.projects.advance, {
  owner,
  id,
  expectedVersion: chosen.version,
  targetDay: 1000,
});
assert.equal(finished.day, 19);
assert.equal(finished.spentCents, 740000);
const replayId = await client.mutation(anyApi.projects.replay, { owner, id });
const replay = await client.query(anyApi.projects.run, { owner, id: replayId });
assert.equal(replay.state.seed, 42);
assert.equal(replay.state.day, 0);
assert.deepEqual(replay.state.original, finished.original);
console.log(
  "Backend integration passed: workspace isolation, version guards, event stop, approved outcome and frozen replay.",
);
