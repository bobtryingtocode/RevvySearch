import type { McpConnectorSpec } from "../types.js";
import { salesforceMcpSpec } from "./salesforce.js";
import { hubspotMcpSpec } from "./hubspot.js";
import { enrichmentMcpSpec } from "./enrichment.js";
import { gmailMcpSpec } from "./gmail.js";
import { braveSearchMcpSpec } from "./brave-search.js";

/**
 * Registry of all known MCP connector specifications.
 * Each spec defines defaults, required secrets, and metadata
 * for a specific MCP server type.
 */
export const CONNECTOR_SPECS: Record<string, McpConnectorSpec> = {
  salesforce: salesforceMcpSpec,
  hubspot: hubspotMcpSpec,
  apollo: enrichmentMcpSpec,
  gmail: gmailMcpSpec,
  brave_search: braveSearchMcpSpec,
};

/**
 * Get all available connector specs grouped by category.
 */
export function getConnectorSpecsByCategory(): Record<string, McpConnectorSpec[]> {
  const byCategory: Record<string, McpConnectorSpec[]> = {};
  for (const spec of Object.values(CONNECTOR_SPECS)) {
    if (!byCategory[spec.category]) {
      byCategory[spec.category] = [];
    }
    byCategory[spec.category].push(spec);
  }
  return byCategory;
}
