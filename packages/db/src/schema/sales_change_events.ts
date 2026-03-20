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

export const salesChangeEvents = pgTable(
  "sales_change_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    accountId: uuid("account_id").references(() => salesAccounts.id),
    eventType: text("event_type").notNull(),
    severity: text("severity").notNull().default("medium"),
    title: text("title").notNull(),
    summary: text("summary"),
    sourceUrl: text("source_url"),
    recommendedAction: text("recommended_action"),
    acknowledged: text("acknowledged").notNull().default("no"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    detectedAt: timestamp("detected_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyIdx: index("sales_change_events_company_idx").on(table.companyId),
    companyTypeIdx: index("sales_change_events_company_type_idx").on(table.companyId, table.eventType),
    accountIdx: index("sales_change_events_account_idx").on(table.accountId),
    detectedIdx: index("sales_change_events_detected_idx").on(table.companyId, table.detectedAt),
  }),
);
