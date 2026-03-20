import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { agents } from "./agents.js";

export const salesAgentRuns = pgTable(
  "sales_agent_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    agentId: uuid("agent_id").references(() => agents.id),
    agentType: text("agent_type").notNull(),
    status: text("status").notNull().default("running"),
    triggerType: text("trigger_type").notNull(),
    input: jsonb("input").$type<Record<string, unknown>>(),
    output: jsonb("output").$type<Record<string, unknown>>(),
    toolCalls: jsonb("tool_calls").$type<Array<Record<string, unknown>>>().default([]),
    tokensUsed: integer("tokens_used"),
    durationMs: integer("duration_ms"),
    errorMessage: text("error_message"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyIdx: index("sales_agent_runs_company_idx").on(table.companyId),
    companyAgentTypeIdx: index("sales_agent_runs_company_agent_type_idx").on(table.companyId, table.agentType),
    companyStatusIdx: index("sales_agent_runs_company_status_idx").on(table.companyId, table.status),
    agentIdx: index("sales_agent_runs_agent_idx").on(table.agentId),
  }),
);
