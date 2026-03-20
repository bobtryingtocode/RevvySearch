import type { SalesAgentType, McpConnectorCategory } from "@paperclipai/shared";

/**
 * Defines the specification for a specialized sales agent.
 * Each agent type has specific MCP server requirements, prompt templates,
 * and output schemas.
 */
export interface SalesAgentDefinition {
  type: SalesAgentType;
  name: string;
  description: string;
  role: string;
  icon: string;
  requiredConnectors: McpConnectorCategory[];
  systemPrompt: string;
  capabilities: string[];
}

/**
 * Input to trigger a sales agent run.
 */
export interface SalesAgentRunInput {
  companyId: string;
  agentType: SalesAgentType;
  trigger: "scheduled" | "on_demand" | "chain" | "event";
  params?: Record<string, unknown>;
  accountIds?: string[];
  query?: string;
}

/**
 * Output from a completed sales agent run.
 */
export interface SalesAgentRunOutput {
  agentType: SalesAgentType;
  status: "completed" | "failed";
  results: Record<string, unknown>;
  toolCallCount: number;
  tokensUsed: number;
  durationMs: number;
  error?: string;
}

/**
 * Chain step for sequential orchestration patterns.
 */
export interface OrchestrationChainStep {
  agentType: SalesAgentType;
  inputMapper: (previousOutput: Record<string, unknown>) => Record<string, unknown>;
}

/**
 * Orchestration workflow definition.
 */
export interface OrchestrationWorkflow {
  name: string;
  description: string;
  pattern: "sequential" | "parallel" | "fan_out";
  steps: OrchestrationChainStep[];
}
