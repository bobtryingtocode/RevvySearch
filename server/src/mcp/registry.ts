import { logger } from "../middleware/logger.js";
import type { McpClient } from "./client.js";
import type { McpSessionInfo } from "./types.js";
import type { McpConnectorCategory } from "@paperclipai/shared";

/**
 * In-memory registry of active MCP client sessions.
 * Keyed by companyId + connectorId for multi-tenant isolation.
 */
export class McpSessionRegistry {
  /** Map<companyId, Map<connectorId, McpClient>> */
  private sessions = new Map<string, Map<string, McpClient>>();

  /**
   * Register a connected MCP client session.
   */
  register(companyId: string, connectorId: string, client: McpClient): void {
    if (!this.sessions.has(companyId)) {
      this.sessions.set(companyId, new Map());
    }
    this.sessions.get(companyId)!.set(connectorId, client);
    logger.info({ companyId, connectorId }, "MCP session registered");
  }

  /**
   * Get a specific client session.
   */
  get(companyId: string, connectorId: string): McpClient | undefined {
    return this.sessions.get(companyId)?.get(connectorId);
  }

  /**
   * Get all active sessions for a company.
   */
  getAll(companyId: string): Map<string, McpClient> {
    return this.sessions.get(companyId) ?? new Map();
  }

  /**
   * Count active sessions for a company.
   */
  count(companyId: string): number {
    return this.sessions.get(companyId)?.size ?? 0;
  }

  /**
   * Remove and disconnect a specific session.
   */
  async remove(companyId: string, connectorId: string): Promise<void> {
    const client = this.sessions.get(companyId)?.get(connectorId);
    if (client) {
      await client.disconnect();
      this.sessions.get(companyId)!.delete(connectorId);
      if (this.sessions.get(companyId)!.size === 0) {
        this.sessions.delete(companyId);
      }
      logger.info({ companyId, connectorId }, "MCP session removed");
    }
  }

  /**
   * Remove and disconnect all sessions for a company.
   */
  async removeAll(companyId: string): Promise<void> {
    const companySessions = this.sessions.get(companyId);
    if (companySessions) {
      for (const [connectorId, client] of companySessions) {
        try {
          await client.disconnect();
        } catch (err) {
          logger.warn({ companyId, connectorId, err }, "Error disconnecting MCP session");
        }
      }
      this.sessions.delete(companyId);
    }
  }

  /**
   * Get session info for all active connections for a company.
   */
  getSessionInfos(companyId: string): McpSessionInfo[] {
    const companySessions = this.sessions.get(companyId);
    if (!companySessions) return [];

    const infos: McpSessionInfo[] = [];
    for (const [connectorId, client] of companySessions) {
      infos.push({
        connectorId,
        companyId,
        serverType: "",
        category: "crm" as McpConnectorCategory,
        transport: "stdio",
        tools: client.tools,
        resources: client.resources,
        status: client.status,
        connectedAt: client.connectedAt ?? new Date(),
      });
    }
    return infos;
  }

  /**
   * Disconnect all sessions across all tenants (for graceful shutdown).
   */
  async shutdown(): Promise<void> {
    for (const [companyId] of this.sessions) {
      await this.removeAll(companyId);
    }
  }
}

/** Singleton registry instance */
export const mcpSessionRegistry = new McpSessionRegistry();
