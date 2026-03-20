import { mcpSessionRegistry } from "./registry.js";
import { logger } from "../middleware/logger.js";
import type { McpToolDefinition, McpToolResult } from "./types.js";

/**
 * Proxies tool calls from sales agents to the appropriate MCP server.
 * Handles tool routing across multiple connected MCP servers and
 * records tool call metadata for audit logging.
 */
export class McpToolProxy {
  constructor(private readonly companyId: string) {}

  /**
   * Get all available tools across all connected MCP servers for this company.
   */
  getAvailableTools(): Array<McpToolDefinition & { connectorId: string }> {
    const sessions = mcpSessionRegistry.getAll(this.companyId);
    const tools: Array<McpToolDefinition & { connectorId: string }> = [];

    for (const [connectorId, client] of sessions) {
      if (client.status === "connected") {
        for (const tool of client.tools) {
          tools.push({ ...tool, connectorId });
        }
      }
    }

    return tools;
  }

  /**
   * Call a tool by name, automatically routing to the correct MCP server.
   * If the same tool name exists on multiple servers, uses the first match.
   */
  async callTool(
    toolName: string,
    args: Record<string, unknown> = {},
  ): Promise<McpToolResult & { connectorId: string }> {
    const sessions = mcpSessionRegistry.getAll(this.companyId);

    for (const [connectorId, client] of sessions) {
      if (client.status !== "connected") continue;

      const hasTool = client.tools.some((t) => t.name === toolName);
      if (hasTool) {
        logger.info(
          { companyId: this.companyId, connectorId, toolName },
          "Proxying MCP tool call",
        );

        const result = await client.callTool(toolName, args);
        return { ...result, connectorId };
      }
    }

    throw new Error(
      `Tool "${toolName}" not found on any connected MCP server for company ${this.companyId}`,
    );
  }

  /**
   * Call a tool on a specific connector.
   */
  async callToolOnConnector(
    connectorId: string,
    toolName: string,
    args: Record<string, unknown> = {},
  ): Promise<McpToolResult> {
    const client = mcpSessionRegistry.get(this.companyId, connectorId);
    if (!client || client.status !== "connected") {
      throw new Error(`MCP connector ${connectorId} is not connected`);
    }

    return client.callTool(toolName, args);
  }
}
