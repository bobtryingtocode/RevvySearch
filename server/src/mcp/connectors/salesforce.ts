import type { McpConnectorSpec } from "../types.js";

export const salesforceMcpSpec: McpConnectorSpec = {
  serverType: "salesforce",
  displayName: "Salesforce CRM",
  category: "crm",
  supportedTransports: ["stdio", "sse", "streamable-http"],
  defaultTransport: "stdio",
  requiredSecrets: ["SALESFORCE_ACCESS_TOKEN", "SALESFORCE_INSTANCE_URL"],
  defaultCommand: "npx",
  defaultArgs: ["-y", "@salesforce/mcp"],
  description:
    "Connect to Salesforce CRM via the official Salesforce DX MCP Server. " +
    "Provides tools for querying accounts, contacts, opportunities, and custom objects via SOQL. " +
    "Supports read and write operations. " +
    "In production, use SSE or streamable-http transport for multi-tenant scaling.",
};
