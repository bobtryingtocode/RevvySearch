import { Router } from "express";
import type { Db } from "@paperclipai/db";
import { salesOrchestrator } from "../services/sales-agents/orchestrator.js";
import { subscriptionGuard } from "../middleware/subscription-guard.js";
import { assertCompanyAccess } from "./authz.js";
import type { SalesAgentType } from "@paperclipai/shared";

export function salesAgentRoutes(db: Db) {
  const router = Router();
  const orchestrator = salesOrchestrator(db);
  const guard = subscriptionGuard(db);

  /** Get all sales agent definitions (static metadata). */
  router.get("/sales/agent-definitions", async (_req, res) => {
    res.json(orchestrator.getDefinitions());
  });

  /** Trigger a single agent run. Protected by subscription guard. */
  router.post("/companies/:companyId/sales/agents/run", guard, async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const { agentType, params, accountIds, query } = req.body as {
      agentType: SalesAgentType;
      params?: Record<string, unknown>;
      accountIds?: string[];
      query?: string;
    };
    const result = await orchestrator.runAgent({
      companyId,
      agentType,
      trigger: "on_demand",
      params,
      accountIds,
      query,
    });
    res.json(result);
  });

  /** Trigger a sequential chain of agents. Protected by subscription guard. */
  router.post("/companies/:companyId/sales/agents/chain", guard, async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const { chain, params } = req.body as {
      chain: SalesAgentType[];
      params?: Record<string, unknown>;
    };
    const results = await orchestrator.runSequentialChain(companyId, chain, params);
    res.json(results);
  });

  /** Trigger a parallel fan-out of agents. Protected by subscription guard. */
  router.post("/companies/:companyId/sales/agents/fan-out", guard, async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const { agentTypes, params } = req.body as {
      agentTypes: SalesAgentType[];
      params?: Record<string, unknown>;
    };
    const results = await orchestrator.runParallelFanOut(companyId, agentTypes, params);
    res.json(results);
  });

  /** On-demand query routed to the best agent. Protected by subscription guard. */
  router.post("/companies/:companyId/sales/agents/query", guard, async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const { query, agentType } = req.body as { query: string; agentType?: SalesAgentType };
    const result = await orchestrator.runOnDemand(companyId, query, agentType);
    res.json(result);
  });

  /** Trigger a full territory sweep. Protected by subscription guard. */
  router.post("/companies/:companyId/sales/agents/sweep", guard, async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const results = await orchestrator.runScheduledSweep(companyId);
    res.json(results);
  });

  return router;
}
