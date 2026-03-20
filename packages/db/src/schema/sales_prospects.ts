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

export const salesProspects = pgTable(
  "sales_prospects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    accountId: uuid("account_id").references(() => salesAccounts.id),
    externalId: text("external_id"),
    firstName: text("first_name"),
    lastName: text("last_name"),
    email: text("email"),
    title: text("title"),
    department: text("department"),
    qualificationScore: integer("qualification_score"),
    qualificationReason: text("qualification_reason"),
    status: text("status").notNull().default("new"),
    source: text("source"),
    enrichmentData: jsonb("enrichment_data").$type<Record<string, unknown>>(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyIdx: index("sales_prospects_company_idx").on(table.companyId),
    companyStatusIdx: index("sales_prospects_company_status_idx").on(table.companyId, table.status),
    companyScoreIdx: index("sales_prospects_company_score_idx").on(table.companyId, table.qualificationScore),
    accountIdx: index("sales_prospects_account_idx").on(table.accountId),
    externalIdx: index("sales_prospects_external_idx").on(table.companyId, table.externalId),
  }),
);
