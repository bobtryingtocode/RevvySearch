import {
  pgTable,
  uuid,
  text,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { companies } from "./companies.js";

export const mcpConnectors = pgTable(
  "mcp_connectors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    name: text("name").notNull(),
    category: text("category").notNull(),
    serverType: text("server_type").notNull(),
    transport: text("transport").notNull().default("stdio"),
    connectionConfig: jsonb("connection_config").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").notNull().default("inactive"),
    lastHealthCheckAt: timestamp("last_health_check_at", { withTimezone: true }),
    healthStatus: text("health_status"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyIdx: index("mcp_connectors_company_idx").on(table.companyId),
    companyCategoryIdx: index("mcp_connectors_company_category_idx").on(table.companyId, table.category),
    companyStatusIdx: index("mcp_connectors_company_status_idx").on(table.companyId, table.status),
  }),
);
