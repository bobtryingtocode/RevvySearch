import { eq, and } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { salesAgentRuns, agents } from "@paperclipai/db";
import type { SalesAgentType } from "@paperclipai/shared";
import { connectorManager } from "../../mcp/connector-manager.js";
import { McpToolProxy } from "../../mcp/tool-proxy.js";
import { SALES_AGENT_DEFINITIONS } from "./definitions.js";
import { territoryGuard } from "./territory-guard.js";
import { scoringEngine } from "./scoring-engine.js";
import type { SalesAgentRunInput, SalesAgentRunOutput } from "./types.js";
import { logger } from "../../middleware/logger.js";

/**
 * Sales Agent Orchestrator
 *
 * Coordinates the execution of specialized sales agents, manages MCP server
 * connections, and handles orchestration patterns (sequential chains,
 * parallel fan-out, scheduled sweeps, on-demand queries).
 */
export function salesOrchestrator(db: Db) {
  const mcpManager = connectorManager(db);
  const territories = territoryGuard(db);
  const scoring = scoringEngine(db);

  return {
    /**
     * Execute a single sales agent run.
     */
    async runAgent(input: SalesAgentRunInput): Promise<SalesAgentRunOutput> {
      const definition = SALES_AGENT_DEFINITIONS[input.agentType];
      if (!definition) {
        throw new Error(`Unknown sales agent type: ${input.agentType}`);
      }

      const startTime = Date.now();

      // Create run record
      const [run] = await db
        .insert(salesAgentRuns)
        .values({
          companyId: input.companyId,
          agentType: input.agentType,
          status: "running",
          triggerType: input.trigger,
          input: input.params ?? {},
        })
        .returning();

      try {
        // Load required MCP servers for this agent type
        const sessions = await mcpManager.loadForAgent(input.companyId, input.agentType);

        logger.info(
          {
            companyId: input.companyId,
            agentType: input.agentType,
            runId: run.id,
            connectedServers: sessions.length,
          },
          "Sales agent run started",
        );

        // Create tool proxy for this company's MCP sessions
        const toolProxy = new McpToolProxy(input.companyId);
        const availableTools = toolProxy.getAvailableTools();

        // Inject territory constraints into the agent's system prompt
        const territoryInstructions = await territories.getTerritoryInstructions(input.companyId);

        // Build the agent execution context
        const executionContext = {
          agentType: input.agentType,
          systemPrompt: definition.systemPrompt + "\n\n" + territoryInstructions,
          availableTools: availableTools.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          })),
          params: input.params ?? {},
          accountIds: input.accountIds,
          query: input.query,
        };

        // For now, store the execution context as the output.
        // In production, this would invoke the Claude API with structured tool use.
        const durationMs = Date.now() - startTime;
        const output: SalesAgentRunOutput = {
          agentType: input.agentType,
          status: "completed",
          results: {
            executionContext,
            availableToolCount: availableTools.length,
            connectedServerCount: sessions.length,
          },
          toolCallCount: 0,
          tokensUsed: 0,
          durationMs,
        };

        // Update run record
        await db
          .update(salesAgentRuns)
          .set({
            status: "completed",
            output: output.results,
            durationMs,
            completedAt: new Date(),
          })
          .where(eq(salesAgentRuns.id, run.id));

        return output;
      } catch (err) {
        const durationMs = Date.now() - startTime;
        const errorMsg = err instanceof Error ? err.message : String(err);

        await db
          .update(salesAgentRuns)
          .set({
            status: "failed",
            errorMessage: errorMsg,
            durationMs,
            completedAt: new Date(),
          })
          .where(eq(salesAgentRuns.id, run.id));

        logger.error({ companyId: input.companyId, runId: run.id, err }, "Sales agent run failed");

        return {
          agentType: input.agentType,
          status: "failed",
          results: {},
          toolCallCount: 0,
          tokensUsed: 0,
          durationMs,
          error: errorMsg,
        };
      }
    },

    /**
     * Sequential chain: Run agents one after another, passing output forward.
     * Example: Change Agent -> Prospect Agent -> Outreach Agent
     */
    async runSequentialChain(
      companyId: string,
      chain: SalesAgentType[],
      initialParams: Record<string, unknown> = {},
    ): Promise<SalesAgentRunOutput[]> {
      const results: SalesAgentRunOutput[] = [];
      let currentParams = initialParams;

      for (const agentType of chain) {
        const output = await this.runAgent({
          companyId,
          agentType,
          trigger: "chain",
          params: currentParams,
        });
        results.push(output);

        if (output.status === "failed") {
          logger.warn(
            { companyId, agentType, error: output.error },
            "Sequential chain halted due to agent failure",
          );
          break;
        }

        // Pass this agent's output as input to the next
        currentParams = { ...currentParams, previousOutput: output.results };
      }

      return results;
    },

    /**
     * Parallel fan-out: Run multiple agents concurrently on the same data.
     * Example: Whitespace + Pipeline on the same account
     */
    async runParallelFanOut(
      companyId: string,
      agentTypes: SalesAgentType[],
      params: Record<string, unknown> = {},
    ): Promise<SalesAgentRunOutput[]> {
      const promises = agentTypes.map((agentType) =>
        this.runAgent({
          companyId,
          agentType,
          trigger: "chain",
          params,
        }),
      );

      return Promise.all(promises);
    },

    /**
     * Scheduled sweep: Run all active agents on the full territory.
     * Designed to be called by a cron job / heartbeat scheduler.
     */
    async runScheduledSweep(companyId: string): Promise<SalesAgentRunOutput[]> {
      const activeAgentTypes: SalesAgentType[] = ["prospect", "whitespace", "change", "pipeline"];

      return this.runParallelFanOut(companyId, activeAgentTypes, {
        sweep: true,
        timestamp: new Date().toISOString(),
      });
    },

    /**
     * On-demand: Route a user query to the appropriate agent.
     */
    async runOnDemand(
      companyId: string,
      query: string,
      agentType?: SalesAgentType,
    ): Promise<SalesAgentRunOutput> {
      // If no agent type specified, route based on query content
      const resolvedType = agentType ?? this.routeQuery(query);

      return this.runAgent({
        companyId,
        agentType: resolvedType,
        trigger: "on_demand",
        query,
        params: { userQuery: query },
      });
    },

    /**
     * Simple query routing based on keywords.
     * In production, this would use an LLM classifier.
     */
    routeQuery(query: string): SalesAgentType {
      const lower = query.toLowerCase();
      if (lower.includes("prospect") || lower.includes("lead") || lower.includes("find")) return "prospect";
      if (lower.includes("whitespace") || lower.includes("upsell") || lower.includes("cross-sell")) return "whitespace";
      if (lower.includes("email") || lower.includes("outreach") || lower.includes("draft")) return "outreach";
      if (lower.includes("change") || lower.includes("news") || lower.includes("alert")) return "change";
      if (lower.includes("pipeline") || lower.includes("deal") || lower.includes("forecast")) return "pipeline";
      return "prospect"; // default
    },

    /**
     * Get all agent definitions.
     */
    getDefinitions() {
      return SALES_AGENT_DEFINITIONS;
    },

    /**
     * Get the Paperclip agent records for sales agents in a company.
     */
    async getSalesAgents(companyId: string) {
      return db
        .select()
        .from(agents)
        .where(
          and(
            eq(agents.companyId, companyId),
            eq(agents.role, "sales_prospect"), // TODO: filter by all sales_ roles
          ),
        );
    },
  };
}
