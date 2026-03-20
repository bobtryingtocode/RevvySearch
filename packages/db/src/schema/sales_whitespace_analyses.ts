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

export const salesWhitespaceAnalyses = pgTable(
  "sales_whitespace_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    accountId: uuid("account_id").notNull().references(() => salesAccounts.id),
    installedProducts: jsonb("installed_products").$type<string[]>().default([]),
    availableProducts: jsonb("available_products").$type<string[]>().default([]),
    gapProducts: jsonb("gap_products").$type<string[]>().default([]),
    revenuePotentialCents: integer("revenue_potential_cents"),
    analysis: text("analysis"),
    recommendations: jsonb("recommendations").$type<string[]>().default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    analyzedAt: timestamp("analyzed_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyIdx: index("sales_whitespace_company_idx").on(table.companyId),
    accountIdx: index("sales_whitespace_account_idx").on(table.accountId),
  }),
);
