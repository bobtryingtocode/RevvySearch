import { eq, and } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { mcpConnectors } from "@paperclipai/db";
import type { SalesAgentType, McpConnectorCategory } from "@paperclipai/shared";
import { McpClient } from "./client.js";
import { mcpSessionRegistry } from "./registry.js";
import { CONNECTOR_SPECS } from "./connectors/index.js";
import { TransportFactory } from "./transport-factory.js";
import { credentialResolver } from "./credential-resolver.js";
import type { McpConnectionConfig, McpHealthCheckResult, McpSessionInfo } from "./types.js";
import { logger } from "../middleware/logger.js";

/**
 * Maximum number of MCP servers that can be active per agent session.
 * Research shows that connecting too many servers degrades agent performance
 * by consuming context window with tool definitions.
 */
const MAX_CONNECTIONS_PER_SESSION = 4;

/**
 * Maps sales agent types to their required MCP connector categories.
 */
const AGENT_CONNECTOR_REQUIREMENTS: Record<SalesAgentType, McpConnectorCategory[]> = {
  prospect: ["crm", "enrichment", "signals"],
  whitespace: ["crm", "financial"],
  outreach: ["crm", "communication", "enrichment"],
  change: ["signals", "financial", "crm"],
  pipeline: ["crm", "communication"],
};

export function connectorManager(db: Db) {
  const credentials = credentialResolver(db);

  return {
    /**
     * Load and connect the MCP servers needed for a specific agent type.
     * Respects the MAX_CONNECTIONS_PER_SESSION limit.
     *
     * Uses TransportFactory for environment-aware transport selection
     * and CredentialResolver for per-tenant secret injection.
     */
    async loadForAgent(
      companyId: string,
      agentType: SalesAgentType,
    ): Promise<McpSessionInfo[]> {
      const requiredCategories = AGENT_CONNECTOR_REQUIREMENTS[agentType];
      if (!requiredCategories) {
        throw new Error(`Unknown agent type: ${agentType}`);
      }

      // Fetch active connectors for the required categories
      const connectors = await db
        .select()
        .from(mcpConnectors)
        .where(
          and(
            eq(mcpConnectors.companyId, companyId),
            eq(mcpConnectors.status, "active"),
          ),
        );

      // Filter to required categories and limit to MAX_CONNECTIONS_PER_SESSION
      const relevantConnectors = connectors
        .filter((c) => requiredCategories.includes(c.category as McpConnectorCategory))
        .slice(0, MAX_CONNECTIONS_PER_SESSION);

      const sessions: McpSessionInfo[] = [];

      for (const connector of relevantConnectors) {
        // Skip if already connected
        const existing = mcpSessionRegistry.get(companyId, connector.id);
        if (existing && existing.status === "connected") {
          sessions.push({
            connectorId: connector.id,
            companyId,
            serverType: connector.serverType,
            category: connector.category as McpConnectorCategory,
            transport: connector.transport as "stdio" | "sse" | "streamable-http",
            tools: existing.tools,
            resources: existing.resources,
            status: "connected",
            connectedAt: existing.connectedAt ?? new Date(),
          });
          continue;
        }

        // Resolve connection config and credentials
        const config = connector.connectionConfig as McpConnectionConfig;
        const spec = CONNECTOR_SPECS[connector.serverType];

        // Resolve per-tenant credentials from secret vault
        const creds = await credentials.resolve(companyId, connector.serverType, spec);

        // Let TransportFactory decide the optimal transport
        const resolvedTransport = TransportFactory.resolveTransport(
          connector.serverType,
          spec,
          {
            command: config.command ?? spec?.defaultCommand,
            args: config.args ?? spec?.defaultArgs,
            url: config.url ?? spec?.defaultUrl,
            env: { ...(config.env ?? {}), ...creds.env },
          },
          connector.transport as "stdio" | "sse" | "streamable-http",
        );

        const client = new McpClient(
          connector.id,
          connector.serverType,
          resolvedTransport,
          {
            command: config.command ?? spec?.defaultCommand,
            args: config.args ?? spec?.defaultArgs,
            url: config.url ?? spec?.defaultUrl,
            env: { ...(config.env ?? {}), ...creds.env },
          },
          spec,
          creds,
        );

        try {
          await client.connect();
          mcpSessionRegistry.register(companyId, connector.id, client);

          sessions.push({
            connectorId: connector.id,
            companyId,
            serverType: connector.serverType,
            category: connector.category as McpConnectorCategory,
            transport: resolvedTransport,
            tools: client.tools,
            resources: client.resources,
            status: "connected",
            connectedAt: client.connectedAt ?? new Date(),
          });
        } catch (err) {
          logger.error({ companyId, connectorId: connector.id, err }, "Failed to connect MCP server");
          // Update connector status in DB
          await db
            .update(mcpConnectors)
            .set({ status: "error", healthStatus: String(err) })
            .where(eq(mcpConnectors.id, connector.id));
        }
      }

      return sessions;
    },

    /**
     * Perform a health check on a specific connector.
     */
    async healthCheck(companyId: string, connectorId: string): Promise<McpHealthCheckResult> {
      const start = Date.now();

      const connector = await db
        .select()
        .from(mcpConnectors)
        .where(and(eq(mcpConnectors.id, connectorId), eq(mcpConnectors.companyId, companyId)))
        .then((rows) => rows[0] ?? null);

      if (!connector) {
        return {
          connectorId,
          healthy: false,
          toolCount: 0,
          resourceCount: 0,
          latencyMs: Date.now() - start,
          error: "Connector not found",
          checkedAt: new Date(),
        };
      }

      const config = connector.connectionConfig as McpConnectionConfig;
      const spec = CONNECTOR_SPECS[connector.serverType];
      const creds = await credentials.resolve(companyId, connector.serverType, spec);

      const resolvedTransport = TransportFactory.resolveTransport(
        connector.serverType,
        spec,
        {
          command: config.command ?? spec?.defaultCommand,
          args: config.args ?? spec?.defaultArgs,
          url: config.url ?? spec?.defaultUrl,
          env: { ...(config.env ?? {}), ...creds.env },
        },
        connector.transport as "stdio" | "sse" | "streamable-http",
      );

      const client = new McpClient(
        connectorId,
        connector.serverType,
        resolvedTransport,
        {
          command: config.command ?? spec?.defaultCommand,
          args: config.args ?? spec?.defaultArgs,
          url: config.url ?? spec?.defaultUrl,
          env: { ...(config.env ?? {}), ...creds.env },
        },
        spec,
        creds,
      );

      try {
        await client.connect();
        const result: McpHealthCheckResult = {
          connectorId,
          healthy: true,
          toolCount: client.tools.length,
          resourceCount: client.resources.length,
          latencyMs: Date.now() - start,
          checkedAt: new Date(),
        };
        await client.disconnect();

        // Update DB with health status
        await db
          .update(mcpConnectors)
          .set({
            healthStatus: "healthy",
            lastHealthCheckAt: result.checkedAt,
            status: "active",
          })
          .where(eq(mcpConnectors.id, connectorId));

        return result;
      } catch (err) {
        const result: McpHealthCheckResult = {
          connectorId,
          healthy: false,
          toolCount: 0,
          resourceCount: 0,
          latencyMs: Date.now() - start,
          error: String(err),
          checkedAt: new Date(),
        };

        await db
          .update(mcpConnectors)
          .set({
            healthStatus: `error: ${String(err)}`,
            lastHealthCheckAt: result.checkedAt,
            status: "error",
          })
          .where(eq(mcpConnectors.id, connectorId));

        return result;
      }
    },

    /**
     * Disconnect all MCP sessions for a company.
     */
    async disconnectAll(companyId: string): Promise<void> {
      await mcpSessionRegistry.removeAll(companyId);
    },

    /**
     * Get the connector requirements for a given agent type.
     */
    getRequiredCategories(agentType: SalesAgentType): McpConnectorCategory[] {
      return AGENT_CONNECTOR_REQUIREMENTS[agentType] ?? [];
    },

    /**
     * Check credential readiness for a connector.
     */
    async checkCredentials(companyId: string, serverType: string) {
      const spec = CONNECTOR_SPECS[serverType];
      if (!spec) return { complete: true, missing: [] };
      return credentials.hasRequiredCredentials(companyId, spec);
    },
  };
}
