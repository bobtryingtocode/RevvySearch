import type { McpConnectorSpec } from "../types.js";

export const enrichmentMcpSpec: McpConnectorSpec = {
  serverType: "apollo",
  displayName: "Apollo.io Enrichment",
  category: "enrichment",
  supportedTransports: ["stdio", "sse"],
  defaultTransport: "stdio",
  requiredSecrets: ["APOLLO_API_KEY"],
  defaultCommand: "npx",
  defaultArgs: ["-y", "apollo-mcp-server"],
  description:
    "Connect to Apollo.io for prospect enrichment and discovery. " +
    "Provides tools for people search, company enrichment, email finding, " +
    "and technographic data. Used by Prospect and Outreach agents.",
};
