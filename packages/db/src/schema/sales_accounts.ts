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

export const salesAccounts = pgTable(
  "sales_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    externalId: text("external_id"),
    name: text("name").notNull(),
    domain: text("domain"),
    industry: text("industry"),
    employeeCount: integer("employee_count"),
    annualRevenueCents: integer("annual_revenue_cents"),
    healthScore: integer("health_score"),
    territory: text("territory"),
    ownerAgentId: uuid("owner_agent_id").references(() => agents.id),
    installedProducts: jsonb("installed_products").$type<string[]>().default([]),
    crmSource: text("crm_source"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyIdx: index("sales_accounts_company_idx").on(table.companyId),
    companyTerritoryIdx: index("sales_accounts_company_territory_idx").on(table.companyId, table.territory),
    companyHealthIdx: index("sales_accounts_company_health_idx").on(table.companyId, table.healthScore),
    externalIdx: index("sales_accounts_external_idx").on(table.companyId, table.externalId),
  }),
);
