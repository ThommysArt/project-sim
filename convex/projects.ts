import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import {
  teachingCases,
  validateCase,
  createRun,
  advanceRun,
  chooseDecision,
} from "../packages/core/src/index";

function ownerKey(key: string) {
  if (!/^[a-f0-9]{64}$/.test(key))
    throw new Error("Invalid local workspace key.");
  return key;
}
export const library = query({
  args: { owner: v.string() },
  handler: async (ctx, args) => {
    const owner = ownerKey(args.owner);
    return ctx.db
      .query("cases")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .collect();
  },
});
export const saveCase = mutation({
  args: { owner: v.string(), document: v.any() },
  handler: async (ctx, args) => {
    ownerKey(args.owner);
    const document = validateCase(args.document);
    const own = await ctx.db
      .query("cases")
      .withIndex("by_owner", (q) => q.eq("owner", args.owner))
      .collect();
    const existing = own.find((c) => c.document.id === document.id);
    if (existing) {
      await ctx.db.patch(existing._id, { document, updatedAt: Date.now() });
      return existing._id;
    }
    return ctx.db.insert("cases", {
      owner: args.owner,
      document,
      updatedAt: Date.now(),
    });
  },
});
export const runs = query({
  args: { owner: v.string() },
  handler: async (ctx, args) => {
    ownerKey(args.owner);
    return (
      await ctx.db
        .query("runs")
        .withIndex("by_owner", (q) => q.eq("owner", args.owner))
        .collect()
    ).sort((a, b) => b.updatedAt - a.updatedAt);
  },
});
export const run = query({
  args: { owner: v.string(), id: v.id("runs") },
  handler: async (ctx, args) => {
    ownerKey(args.owner);
    const run = await ctx.db.get(args.id);
    if (!run || run.owner !== args.owner) return null;
    return run;
  },
});
export const startRun = mutation({
  args: {
    owner: v.string(),
    caseId: v.string(),
    startDate: v.string(),
    seed: v.number(),
  },
  handler: async (ctx, args) => {
    ownerKey(args.owner);
    let document = teachingCases.find((p) => p.id === args.caseId);
    if (!document) {
      const cases = await ctx.db
        .query("cases")
        .withIndex("by_owner", (q) => q.eq("owner", args.owner))
        .collect();
      document = cases.find((p) => p.document.id === args.caseId)?.document;
    }
    if (!document) throw new Error("Project case not found.");
    const state = createRun(document, args.startDate, args.seed);
    return ctx.db.insert("runs", {
      owner: args.owner,
      title: document.title,
      caseId: document.id,
      state,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});
export const advance = mutation({
  args: {
    owner: v.string(),
    id: v.id("runs"),
    expectedVersion: v.number(),
    targetDay: v.number(),
  },
  handler: async (ctx, args) => {
    ownerKey(args.owner);
    const record = await ctx.db.get(args.id);
    if (!record || record.owner !== args.owner)
      throw new Error("Run not found.");
    if (record.state.version !== args.expectedVersion)
      throw new Error("This run changed. Retry with the current state.");
    const state = advanceRun(record.state, args.targetDay);
    await ctx.db.patch(args.id, { state, updatedAt: Date.now() });
    return state;
  },
});
export const decide = mutation({
  args: {
    owner: v.string(),
    id: v.id("runs"),
    expectedVersion: v.number(),
    eventId: v.string(),
    optionId: v.string(),
  },
  handler: async (ctx, args) => {
    ownerKey(args.owner);
    const record = await ctx.db.get(args.id);
    if (!record || record.owner !== args.owner)
      throw new Error("Run not found.");
    if (record.state.version !== args.expectedVersion)
      throw new Error("This run changed. Retry with the current state.");
    const state = chooseDecision(record.state, args.eventId, args.optionId);
    await ctx.db.patch(args.id, { state, updatedAt: Date.now() });
    return state;
  },
});
export const replay = mutation({
  args: { owner: v.string(), id: v.id("runs") },
  handler: async (ctx, args) => {
    ownerKey(args.owner);
    const record = await ctx.db.get(args.id);
    if (!record || record.owner !== args.owner)
      throw new Error("Run not found.");
    const state = createRun(
      record.state.original,
      record.state.startDate,
      record.state.seed,
    );
    return ctx.db.insert("runs", {
      owner: args.owner,
      title: record.title,
      caseId: record.caseId,
      state,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});
export const saveImport = mutation({
  args: { owner: v.string(), draft: v.any() },
  handler: async (ctx, args) => {
    ownerKey(args.owner);
    if (
      !args.draft?.source?.filename ||
      JSON.stringify(args.draft).length > 800000
    )
      throw new Error(
        "Import draft is missing a source or is too large to store.",
      );
    return ctx.db.insert("imports", {
      owner: args.owner,
      draft: args.draft,
      createdAt: Date.now(),
    });
  },
});
