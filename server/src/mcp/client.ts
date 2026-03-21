import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import type { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { logger } from "../middleware/logger.js";
import type {
  McpConnectionConfig,
  McpToolDefinition,
  McpToolResult,
  McpResourceDefinition,
  McpSessionInfo,
  McpConnectorSpec,
} from "./types.js";
import type { McpConnectorTransport } from "@paperclipai/shared";
import { TransportFactory } from "./transport-factory.js";
import type { ResolvedCredentials } from "./credential-resolver.js";

type AnyTransport = StdioClientTransport | SSEClientTransport | StreamableHTTPClientTransport;

/**
 * Wraps the MCP SDK Client to provide a managed connection lifecycle
 * for a single MCP server instance.
 *
 * Now delegates transport creation to TransportFactory for:
 *   - Environment-aware transport selection (dev → stdio/mock SSE, prod → SSE/HTTP)
 *   - Per-tenant credential injection
 *   - Dev-mode mock server routing
 */
export class McpClient {
  private client: Client | null = null;
  private transport: AnyTransport | null = null;
  private _tools: McpToolDefinition[] = [];
  private _resources: McpResourceDefinition[] = [];
  private _status: McpSessionInfo["status"] = "disconnected";
  private _connectedAt: Date | null = null;

  constructor(
    private readonly connectorId: string,
    private readonly serverType: string,
    private readonly transportType: McpConnectorTransport,
    private readonly config: McpConnectionConfig,
    private readonly spec?: McpConnectorSpec,
    private readonly credentials?: ResolvedCredentials,
  ) {}

  get tools(): McpToolDefinition[] {
    return this._tools;
  }

  get resources(): McpResourceDefinition[] {
    return this._resources;
  }

  get status(): McpSessionInfo["status"] {
    return this._status;
  }

  get connectedAt(): Date | null {
    return this._connectedAt;
  }

  /**
   * Establish a connection to the MCP server, discover tools and resources.
   */
  async connect(): Promise<void> {
    try {
      this.client = new Client(
        { name: "paperclip-sales-agent", version: "1.0.0" },
        { capabilities: {} },
      );

      this.transport = TransportFactory.createTransport(
        this.serverType,
        this.transportType,
        this.config,
        this.spec,
        this.credentials,
      );
      await this.client.connect(this.transport);
      this._status = "connected";
      this._connectedAt = new Date();

      // Discover tools
      try {
        const toolsResult = await this.client.listTools();
        this._tools = (toolsResult.tools ?? []).map((t) => ({
          name: t.name,
          description: t.description ?? "",
          inputSchema: (t.inputSchema ?? {}) as Record<string, unknown>,
        }));
      } catch {
        this._tools = [];
      }

      // Discover resources
      try {
        const resourcesResult = await this.client.listResources();
        this._resources = (resourcesResult.resources ?? []).map((r) => ({
          uri: r.uri,
          name: r.name,
          description: r.description,
          mimeType: r.mimeType,
        }));
      } catch {
        this._resources = [];
      }

      logger.info(
        {
          connectorId: this.connectorId,
          serverType: this.serverType,
          transport: this.transportType,
          tools: this._tools.length,
          resources: this._resources.length,
        },
        "MCP client connected",
      );
    } catch (err) {
      this._status = "error";
      logger.error(
        { connectorId: this.connectorId, serverType: this.serverType, transport: this.transportType, err },
        "MCP client connection failed",
      );
      throw err;
    }
  }

  /**
   * Call a tool on the connected MCP server.
   */
  async callTool(name: string, args: Record<string, unknown> = {}): Promise<McpToolResult> {
    if (!this.client || this._status !== "connected") {
      throw new Error(`MCP client not connected (status: ${this._status})`);
    }

    const result = await this.client.callTool({ name, arguments: args });
    return {
      content: (result.content ?? []) as McpToolResult["content"],
      isError: result.isError as boolean | undefined,
    };
  }

  /**
   * Disconnect from the MCP server and clean up resources.
   */
  async disconnect(): Promise<void> {
    try {
      if (this.client) {
        await this.client.close();
      }
    } catch (err) {
      logger.warn({ connectorId: this.connectorId, err }, "Error during MCP client disconnect");
    } finally {
      this.client = null;
      this.transport = null;
      this._status = "disconnected";
      this._tools = [];
      this._resources = [];
    }
  }
}
