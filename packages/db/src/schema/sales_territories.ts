import { pgTable, text, uuid, jsonb, boolean, timestamp } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";

/**
 * Territory rules that constrain where sales agents can operate.
 *
 * Territories define inclusion/exclusion boundaries so agents
 * only prospect within approved segments and never touch
 * protected accounts (existing customers, blacklisted companies).
 */
export const salesTerritories = pgTable("sales_territories", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  /**
   * Territory filter rules:
   *   - industries: only match these industries
   *   - states: only match these US states / regions
   *   - minRevenue: minimum annual revenue (cents)
   *   - maxRevenue: maximum annual revenue (cents)
   *   - minEmployees: minimum employee count
   *   - maxEmployees: maximum employee count
   *   - excludedAccountIds: CRM IDs to always skip (blacklist)
   *   - excludedDomains: domains to always skip
   *   - tags: custom inclusion tags
   */
  filters: jsonb("filters")
    .$type<{
      industries?: string[];
      states?: string[];
      minRevenue?: number;
      maxRevenue?: number;
      minEmployees?: number;
      maxEmployees?: number;
      excludedAccountIds?: string[];
      excludedDomains?: string[];
      tags?: string[];
    }>()
    .notNull()
    .default({}),
  type: text("type").notNull().default("inclusion"), // 'inclusion' | 'exclusion'
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
