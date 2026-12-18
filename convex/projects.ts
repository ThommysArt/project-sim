import { query, mutation, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import {
  teachingCases,
  validateCase,
  createRun,
  replayAvailability,
  checkBaseCurrency,
  advanceRun,
  chooseDecision,
  planChange,
} from "../packages/core/src/index";

async function accountOwner(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Sign in to access your hosted workspace.");
  return `account:${identity.tokenIdentifier}`;
}

export const library = query({
  args: {},
  handler: async (ctx) => {
    const owner = await accountOwner(ctx);
    return ctx.db
      .query("cases")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .collect();
  },
});
export const saveCase = mutation({
  args: { document: v.any() },
  handler: async (ctx, args) => {
    const owner = await accountOwner(ctx);
    const document = validateCase(args.document);
    const own = await ctx.db
      .query("cases")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .collect();
    const existing = own.find((c) => c.document.id === document.id);
    checkBaseCurrency(document.currency, existing?.document.currency);
    if (existing) {
      await ctx.db.patch(existing._id, { document, updatedAt: Date.now() });
      return existing._id;
    }
    return ctx.db.insert("cases", {
      owner,
      document,
      updatedAt: Date.now(),
    });
  },
});
export const runs = query({
  args: {},
  handler: async (ctx) => {
    const owner = await accountOwner(ctx);
    return (
      await ctx.db
        .query("runs")
        .withIndex("by_owner", (q) => q.eq("owner", owner))
        .collect()
    ).sort((a, b) => b.updatedAt - a.updatedAt);
  },
});
export const run = query({
  args: { id: v.id("runs") },
  handler: async (ctx, args) => {
    const owner = await accountOwner(ctx);
    const run = await ctx.db.get(args.id);
    if (!run || run.owner !== owner) return null;
    return run;
  },
});
export const startRun = mutation({
  args: {
    caseId: v.string(),
    startDate: v.string(),
    seed: v.number(),
  },
  handler: async (ctx, args) => {
    const owner = await accountOwner(ctx);
    let document = teachingCases.find((p) => p.id === args.caseId);
    if (!document) {
      const cases = await ctx.db
        .query("cases")
        .withIndex("by_owner", (q) => q.eq("owner", owner))
        .collect();
      document = cases.find((p) => p.document.id === args.caseId)?.document;
    }
    if (!document) throw new Error("Project case not found.");
    const state = createRun(document, args.startDate, args.seed);
    return ctx.db.insert("runs", {
      owner,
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
    id: v.id("runs"),
    expectedVersion: v.number(),
    targetDay: v.number(),
  },
  handler: async (ctx, args) => {
    const owner = await accountOwner(ctx);
    const record = await ctx.db.get(args.id);
    if (!record || record.owner !== owner) throw new Error("Run not found.");
    if (record.state.version !== args.expectedVersion)
      throw new Error("This run changed. Retry with the current state.");
    const state = advanceRun(record.state, args.targetDay);
    await ctx.db.patch(args.id, { state, updatedAt: Date.now() });
    return state;
  },
});
export const plan = mutation({
  args: {
    id: v.id("runs"),
    expectedVersion: v.number(),
    action: v.object({
      kind: v.union(
        v.literal("priority"),
        v.literal("defer"),
        v.literal("reserve"),
        v.literal("availability"),
        v.literal("return"),
        v.literal("followUp"),
      ),
      target: v.string(),
      interval: v.optional(v.any()),
      followUp: v.optional(v.any()),
    }),
  },
  handler: async (ctx, args) => {
    const owner = await accountOwner(ctx);
    const record = await ctx.db.get(args.id);
    if (!record || record.owner !== owner) throw new Error("Run not found.");
    if (record.state.version !== args.expectedVersion)
      throw new Error("This run changed. Retry with the current state.");
    const state = planChange(record.state, args.action);
    await ctx.db.patch(args.id, { state, updatedAt: Date.now() });
    return state;
  },
});
export const decide = mutation({
  args: {
    id: v.id("runs"),
    expectedVersion: v.number(),
    eventId: v.string(),
    optionId: v.string(),
    approved: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const owner = await accountOwner(ctx);
    const record = await ctx.db.get(args.id);
    if (!record || record.owner !== owner) throw new Error("Run not found.");
    if (record.state.version !== args.expectedVersion)
      throw new Error("This run changed. Retry with the current state.");
    const state = chooseDecision(
      record.state,
      args.eventId,
      args.optionId,
      args.approved,
    );
    await ctx.db.patch(args.id, { state, updatedAt: Date.now() });
    return state;
  },
});
export const replay = mutation({
  args: { id: v.id("runs") },
  handler: async (ctx, args) => {
    const owner = await accountOwner(ctx);
    const record = await ctx.db.get(args.id);
    if (!record || record.owner !== owner) throw new Error("Run not found.");
    const state = createRun(
      record.state.original,
      record.state.startDate,
      record.state.seed,
      replayAvailability(record.state),
    );
    return ctx.db.insert("runs", {
      owner,
      title: record.title,
      caseId: record.caseId,
      state,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  },
});

export const claimGuestWorkspace = mutation({
  args: { guestKey: v.string() },
  handler: async (ctx, { guestKey }) => {
    const owner = await accountOwner(ctx);
    if (!/^[a-f0-9]{64}$/.test(guestKey))
      throw new Error("Invalid previous workspace key.");

    const guestCases = await ctx.db
      .query("cases")
      .withIndex("by_owner", (q) => q.eq("owner", guestKey))
      .collect();
    const guestRuns = await ctx.db
      .query("runs")
      .withIndex("by_owner", (q) => q.eq("owner", guestKey))
      .collect();
    if (guestCases.length) {
      const accountCases = await ctx.db
        .query("cases")
        .withIndex("by_owner", (q) => q.eq("owner", owner))
        .collect();
      const caseIds = new Set(accountCases.map((entry) => entry.document.id));
      if (guestCases.some((entry) => caseIds.has(entry.document.id)))
        throw new Error(
          "A previous case already exists in this account. No cases or runs were moved.",
        );
    }
    for (const entry of guestCases) await ctx.db.patch(entry._id, { owner });
    for (const entry of guestRuns) await ctx.db.patch(entry._id, { owner });
    return { cases: guestCases.length, runs: guestRuns.length };
  },
});
