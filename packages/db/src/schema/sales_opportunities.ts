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
import { salesAccounts } from "./sales_accounts.js";

export const salesOpportunities = pgTable(
  "sales_opportunities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    accountId: uuid("account_id").references(() => salesAccounts.id),
    name: text("name").notNull(),
    stage: text("stage").notNull().default("discovery"),
    valueCents: integer("value_cents"),
    probability: integer("probability"),
    expectedCloseDate: timestamp("expected_close_date", { withTimezone: true }),
    riskFlags: jsonb("risk_flags").$type<string[]>().default([]),
    nextBestAction: text("next_best_action"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyIdx: index("sales_opportunities_company_idx").on(table.companyId),
    companyStageIdx: index("sales_opportunities_company_stage_idx").on(table.companyId, table.stage),
    accountIdx: index("sales_opportunities_account_idx").on(table.accountId),
  }),
);
