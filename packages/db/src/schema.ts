import { pgTable, uuid, text, timestamp, boolean, integer, numeric, jsonb } from "drizzle-orm/pg-core";

// 1. THE RUNS TABLE (The parent record)
export const runs = pgTable("runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  strategy: text("strategy").notNull(), // zero_shot, few_shot, cot
  model: text("model").notNull(),
  status: text("status").$type<"running" | "completed" | "failed">().default("running"),
  totalCostUsd: numeric("total_cost_usd", { precision: 10, scale: 6 }).default("0"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 2. THE RESULTS TABLE (Individual transcript scores)
export const runResults = pgTable("run_results", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id").references(() => runs.id, { onDelete: "cascade" }),
  transcriptId: text("transcript_id").notNull(),
  isSchemaValid: boolean("is_schema_valid").default(true),
  hallucinationCount: integer("hallucination_count").default(0),
  // Store the scores { chiefComplaint: 1, vitals: 0.8, ... } as JSON
  scores: jsonb("scores").notNull(),
  // Store the actual JSON the AI produced for the dashboard diff view
  prediction: jsonb("prediction").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});