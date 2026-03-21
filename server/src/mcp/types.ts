import type { McpConnectorCategory, McpConnectorTransport } from "@paperclipai/shared";

// ─── MCP Tool Definition ─────────────────────────────────────────────────────

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface McpToolResult {
  content: Array<{
    type: "text" | "image" | "resource";
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  isError?: boolean;
}

// ─── MCP Resource Definition ─────────────────────────────────────────────────

export interface McpResourceDefinition {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

// ─── MCP Connection Config ───────────────────────────────────────────────────

export interface McpConnectionConfig {
  /** For stdio transport: the command to run */
  command?: string;
  /** For stdio transport: arguments to the command */
  args?: string[];
  /** For SSE / streamable-http transport: the server URL */
  url?: string;
  /** Environment variables to inject (resolved from secret vault at runtime) */
  env?: Record<string, string>;
  /** Secret references to resolve from company_secrets before injection */
  secretRefs?: Record<string, string>;
}

// ─── MCP Session ─────────────────────────────────────────────────────────────

export interface McpSessionInfo {
  connectorId: string;
  companyId: string;
  serverType: string;
  category: McpConnectorCategory;
  transport: McpConnectorTransport;
  tools: McpToolDefinition[];
  resources: McpResourceDefinition[];
  status: "connected" | "disconnected" | "error";
  connectedAt: Date;
}

// ─── Connector Spec (static definitions per server type) ─────────────────────

export interface McpConnectorSpec {
  serverType: string;
  displayName: string;
  category: McpConnectorCategory;
  supportedTransports: McpConnectorTransport[];
  defaultTransport: McpConnectorTransport;
  requiredSecrets: string[];
  defaultCommand?: string;
  defaultArgs?: string[];
  defaultUrl?: string;
  description: string;
  /**
   * If true, this connector runs as a shared multi-tenant sidecar service.
   * Credentials are injected per-request via headers rather than at startup.
   * Set to true for SSE/streamable-http connectors in production deployments.
   */
  isShared?: boolean;
}

// ─── Health Check ────────────────────────────────────────────────────────────

export interface McpHealthCheckResult {
  connectorId: string;
  healthy: boolean;
  toolCount: number;
  resourceCount: number;
  latencyMs: number;
  error?: string;
  checkedAt: Date;
}

// ─── Agent MCP Requirements ──────────────────────────────────────────────────

export interface AgentMcpRequirement {
  category: McpConnectorCategory;
  serverTypes?: string[];
  required: boolean;
}
