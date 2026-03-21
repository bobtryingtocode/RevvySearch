import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { McpConnectorTransport } from "@paperclipai/shared";
import type { McpConnectionConfig, McpConnectorSpec } from "./types.js";
import { logger } from "../middleware/logger.js";

type AnyTransport =
  | StdioClientTransport
  | SSEClientTransport
  | StreamableHTTPClientTransport;

/**
 * Dev-mode mock server endpoints.
 * When NODE_ENV === 'development' and no explicit URL is configured,
 * these are used as automatic fallbacks for SSE transport.
 */
const DEV_MOCK_ENDPOINTS: Record<string, string> = {
  salesforce: "http://localhost:3001/sse",
  hubspot: "http://localhost:3002/sse",
  apollo: "http://localhost:3003/sse",
  gmail: "http://localhost:3004/sse",
  brave_search: "http://localhost:3005/sse",
};

/**
 * Universal Transport Factory
 *
 * Auto-selects the optimal transport based on:
 *   1. Explicit config (user-specified transport + URL/command)
 *   2. Environment (production → SSE/streamable-http, development → stdio or mock SSE)
 *   3. Connector spec defaults
 *
 * Handles credential injection via environment variables for stdio
 * and header injection for SSE/HTTP transports.
 */
export class TransportFactory {
  private static readonly isDev = process.env.NODE_ENV !== "production";

  /**
   * Resolve the best transport type for a connector.
   *
   * Priority:
   *   1. Explicit transport in connection config
   *   2. Production → SSE (or streamable-http if supported)
   *   3. Development → stdio (falls back to mock SSE if no command)
   */
  static resolveTransport(
    serverType: string,
    spec: McpConnectorSpec | undefined,
    config: McpConnectionConfig,
    explicitTransport?: McpConnectorTransport,
  ): McpConnectorTransport {
    // 1. Explicit transport always wins
    if (explicitTransport) return explicitTransport;

    // 2. If URL is provided, use SSE or streamable-http
    if (config.url) {
      if (spec?.supportedTransports.includes("streamable-http")) {
        return "streamable-http";
      }
      return "sse";
    }

    // 3. Production prefers SSE/streamable-http
    if (!this.isDev) {
      if (spec?.supportedTransports.includes("streamable-http")) return "streamable-http";
      if (spec?.supportedTransports.includes("sse")) return "sse";
    }

    // 4. If a command is configured, use stdio
    if (config.command || spec?.defaultCommand) return "stdio";

    // 5. Dev fallback: if a mock endpoint exists, use SSE
    if (this.isDev && DEV_MOCK_ENDPOINTS[serverType]) return "sse";

    // 6. Fallback to spec default
    return spec?.defaultTransport ?? "stdio";
  }

  /**
   * Create a transport instance based on resolved config.
   */
  static createTransport(
    serverType: string,
    transportType: McpConnectorTransport,
    config: McpConnectionConfig,
    spec: McpConnectorSpec | undefined,
    credentials?: { accessToken?: string; headers?: Record<string, string> },
  ): AnyTransport {
    switch (transportType) {
      case "stdio":
        return this.createStdioTransport(config, spec, credentials);
      case "sse":
        return this.createSseTransport(serverType, config, spec, credentials);
      case "streamable-http":
        return this.createStreamableHttpTransport(serverType, config, spec, credentials);
      default:
        throw new Error(`Unsupported transport: ${transportType}`);
    }
  }

  private static createStdioTransport(
    config: McpConnectionConfig,
    spec: McpConnectorSpec | undefined,
    credentials?: { accessToken?: string },
  ): StdioClientTransport {
    const command = config.command ?? spec?.defaultCommand;
    if (!command) {
      throw new Error("stdio transport requires a command");
    }

    // Merge environment: process.env < config.env < credential env
    const env: Record<string, string> = {
      ...(process.env as Record<string, string>),
      ...(config.env ?? {}),
    };

    // Inject credentials as environment variables for the subprocess
    if (credentials?.accessToken && spec?.requiredSecrets[0]) {
      env[spec.requiredSecrets[0]] = credentials.accessToken;
    }

    return new StdioClientTransport({
      command,
      args: config.args ?? spec?.defaultArgs ?? [],
      env,
    });
  }

  private static createSseTransport(
    serverType: string,
    config: McpConnectionConfig,
    spec: McpConnectorSpec | undefined,
    credentials?: { accessToken?: string; headers?: Record<string, string> },
  ): SSEClientTransport {
    const url = this.resolveUrl(serverType, config, spec);
    if (!url) {
      throw new Error(`SSE transport requires a URL for ${serverType}`);
    }

    logger.debug({ serverType, url }, "Creating SSE transport");

    // SSEClientTransport accepts a URL; auth headers go via requestInit
    const requestInit: RequestInit = {};
    if (credentials?.accessToken) {
      requestInit.headers = {
        Authorization: `Bearer ${credentials.accessToken}`,
        ...(credentials.headers ?? {}),
      };
    }

    return new SSEClientTransport(new URL(url), {
      requestInit: Object.keys(requestInit).length > 0 ? requestInit : undefined,
    });
  }

  private static createStreamableHttpTransport(
    serverType: string,
    config: McpConnectionConfig,
    spec: McpConnectorSpec | undefined,
    credentials?: { accessToken?: string; headers?: Record<string, string> },
  ): StreamableHTTPClientTransport {
    const url = this.resolveUrl(serverType, config, spec);
    if (!url) {
      throw new Error(`streamable-http transport requires a URL for ${serverType}`);
    }

    logger.debug({ serverType, url }, "Creating streamable-http transport");

    const requestInit: RequestInit = {};
    if (credentials?.accessToken) {
      requestInit.headers = {
        Authorization: `Bearer ${credentials.accessToken}`,
        ...(credentials.headers ?? {}),
      };
    }

    return new StreamableHTTPClientTransport(new URL(url), {
      requestInit: Object.keys(requestInit).length > 0 ? requestInit : undefined,
    });
  }

  /**
   * Resolve the URL for network transports.
   *
   * Priority:
   *   1. Explicit config.url
   *   2. Environment variable (MCP_{SERVER_TYPE}_URL)
   *   3. Spec default URL
   *   4. Dev-mode mock endpoint
   */
  private static resolveUrl(
    serverType: string,
    config: McpConnectionConfig,
    spec: McpConnectorSpec | undefined,
  ): string | undefined {
    // 1. Explicit
    if (config.url) return config.url;

    // 2. Environment variable
    const envKey = `MCP_${serverType.toUpperCase()}_URL`;
    if (process.env[envKey]) return process.env[envKey];

    // 3. Spec default
    if (spec?.defaultUrl) return spec.defaultUrl;

    // 4. Dev mock fallback
    if (this.isDev) return DEV_MOCK_ENDPOINTS[serverType];

    return undefined;
  }
}
