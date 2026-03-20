import { and, eq, desc } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { mcpConnectors } from "@paperclipai/db";
import { notFound } from "../errors.js";
import type { McpConnectorCategory, McpConnectorTransport, McpConnectorStatus } from "@paperclipai/shared";
import { CONNECTOR_SPECS, getConnectorSpecsByCategory } from "../mcp/connectors/index.js";

export function mcpConnectorService(db: Db) {
  return {
    async list(companyId: string, opts?: { category?: string; status?: string }) {
      const conditions = [eq(mcpConnectors.companyId, companyId)];
      if (opts?.category) conditions.push(eq(mcpConnectors.category, opts.category));
      if (opts?.status) conditions.push(eq(mcpConnectors.status, opts.status));

      return db
        .select()
        .from(mcpConnectors)
        .where(and(...conditions))
        .orderBy(desc(mcpConnectors.updatedAt));
    },

    async getById(companyId: string, connectorId: string) {
      const row = await db
        .select()
        .from(mcpConnectors)
        .where(and(eq(mcpConnectors.id, connectorId), eq(mcpConnectors.companyId, companyId)))
        .then((rows) => rows[0] ?? null);

      if (!row) throw notFound("MCP connector not found");
      return row;
    },

    async create(companyId: string, data: {
      name: string;
      category: McpConnectorCategory;
      serverType: string;
      transport?: McpConnectorTransport;
      connectionConfig?: Record<string, unknown>;
      metadata?: Record<string, unknown>;
    }) {
      const spec = CONNECTOR_SPECS[data.serverType];
      const [row] = await db
        .insert(mcpConnectors)
        .values({
          companyId,
          name: data.name,
          category: data.category,
          serverType: data.serverType,
          transport: data.transport ?? spec?.defaultTransport ?? "stdio",
          connectionConfig: data.connectionConfig ?? {},
          status: "inactive" as McpConnectorStatus,
          metadata: data.metadata,
        })
        .returning();
      return row;
    },

    async update(companyId: string, connectorId: string, data: Partial<{
      name: string;
      transport: McpConnectorTransport;
      connectionConfig: Record<string, unknown>;
      status: McpConnectorStatus;
      metadata: Record<string, unknown>;
    }>) {
      const [row] = await db
        .update(mcpConnectors)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(mcpConnectors.id, connectorId), eq(mcpConnectors.companyId, companyId)))
        .returning();
      if (!row) throw notFound("MCP connector not found");
      return row;
    },

    async delete(companyId: string, connectorId: string) {
      const [row] = await db
        .delete(mcpConnectors)
        .where(and(eq(mcpConnectors.id, connectorId), eq(mcpConnectors.companyId, companyId)))
        .returning();
      if (!row) throw notFound("MCP connector not found");
      return row;
    },

    getAvailableSpecs() {
      return CONNECTOR_SPECS;
    },

    getSpecsByCategory() {
      return getConnectorSpecsByCategory();
    },
  };
}
