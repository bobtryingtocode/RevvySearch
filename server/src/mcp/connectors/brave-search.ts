import type { McpConnectorSpec } from "../types.js";

export const braveSearchMcpSpec: McpConnectorSpec = {
  serverType: "brave_search",
  displayName: "Brave Search",
  category: "signals",
  supportedTransports: ["stdio", "sse"],
  defaultTransport: "stdio",
  requiredSecrets: ["BRAVE_API_KEY"],
  defaultCommand: "npx",
  defaultArgs: ["-y", "@anthropic/mcp-server-brave-search"],
  description:
    "Connect to Brave Search for web intelligence and signal detection. " +
    "Provides tools for web search, news monitoring, and job posting discovery. " +
    "Used by Change Agent for trigger event detection and Prospect Agent for intent signals.",
};
