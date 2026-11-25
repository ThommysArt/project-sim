import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
export default defineSchema({
  cases: defineTable({
    owner: v.string(),
    document: v.any(),
    updatedAt: v.number(),
  }).index("by_owner", ["owner"]),
  runs: defineTable({
    owner: v.string(),
    title: v.string(),
    caseId: v.string(),
    state: v.any(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_owner", ["owner"]),
  imports: defineTable({
    owner: v.string(),
    draft: v.any(),
    createdAt: v.number(),
  }).index("by_owner", ["owner"]),
});
