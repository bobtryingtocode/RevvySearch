import type { McpConnectorSpec } from "../types.js";

export const gmailMcpSpec: McpConnectorSpec = {
  serverType: "gmail",
  displayName: "Gmail",
  category: "communication",
  supportedTransports: ["stdio", "sse"],
  defaultTransport: "stdio",
  requiredSecrets: ["GMAIL_OAUTH_TOKEN"],
  defaultCommand: "npx",
  defaultArgs: ["-y", "gmail-mcp-server"],
  description:
    "Connect to Gmail for email communication. " +
    "Provides tools for reading, sending, and drafting emails. " +
    "Used by the Outreach Agent for personalized email sequences and follow-ups.",
};
