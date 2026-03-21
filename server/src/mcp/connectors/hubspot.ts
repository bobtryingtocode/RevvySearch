import type { McpConnectorSpec } from "../types.js";

export const hubspotMcpSpec: McpConnectorSpec = {
  serverType: "hubspot",
  displayName: "HubSpot CRM",
  category: "crm",
  supportedTransports: ["stdio", "sse"],
  defaultTransport: "stdio",
  requiredSecrets: ["HUBSPOT_ACCESS_TOKEN"],
  defaultCommand: "npx",
  defaultArgs: ["-y", "@hubspot/mcp-server"],
  description:
    "Connect to HubSpot CRM via the native HubSpot MCP Server. " +
    "Provides tools for managing contacts, companies, deals, and engagements. " +
    "Supports full CRUD operations and custom property access.",
};
