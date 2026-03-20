import { Router } from "express";
import type { Db } from "@paperclipai/db";
import { salesOpportunityService } from "../services/sales-opportunities.js";
import { assertCompanyAccess } from "./authz.js";
import type { OpportunityStage } from "@paperclipai/shared";

export function salesOpportunityRoutes(db: Db) {
  const router = Router();
  const svc = salesOpportunityService(db);

  router.get("/companies/:companyId/sales/opportunities", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const { stage, accountId, limit } = req.query as Record<string, string>;
    const opportunities = await svc.list(companyId, {
      stage: stage as OpportunityStage | undefined,
      accountId,
      limit: limit ? Number(limit) : undefined,
    });
    res.json(opportunities);
  });

  router.get("/companies/:companyId/sales/opportunities/:opportunityId", async (req, res) => {
    const { companyId, opportunityId } = req.params as { companyId: string; opportunityId: string };
    assertCompanyAccess(req, companyId);
    const opportunity = await svc.getById(companyId, opportunityId);
    res.json(opportunity);
  });

  router.post("/companies/:companyId/sales/opportunities", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const opportunity = await svc.create(companyId, req.body);
    res.status(201).json(opportunity);
  });

  router.patch("/companies/:companyId/sales/opportunities/:opportunityId", async (req, res) => {
    const { companyId, opportunityId } = req.params as { companyId: string; opportunityId: string };
    assertCompanyAccess(req, companyId);
    const opportunity = await svc.update(companyId, opportunityId, req.body);
    res.json(opportunity);
  });

  router.get("/companies/:companyId/sales/pipeline", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const [stages, summary] = await Promise.all([
      svc.getStageBreakdown(companyId),
      svc.getPipelineSummary(companyId),
    ]);
    res.json({ stages, summary });
  });

  return router;
}
