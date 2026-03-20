import { Router } from "express";
import type { Db } from "@paperclipai/db";
import { salesProspectService } from "../services/sales-prospects.js";
import { assertCompanyAccess } from "./authz.js";
import type { ProspectStatus } from "@paperclipai/shared";

export function salesProspectRoutes(db: Db) {
  const router = Router();
  const svc = salesProspectService(db);

  router.get("/companies/:companyId/sales/prospects", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const { status, accountId, minScore, search, limit } = req.query as Record<string, string>;
    const prospects = await svc.list(companyId, {
      status: status as ProspectStatus | undefined,
      accountId,
      minScore: minScore ? Number(minScore) : undefined,
      search,
      limit: limit ? Number(limit) : undefined,
    });
    res.json(prospects);
  });

  router.get("/companies/:companyId/sales/prospects/:prospectId", async (req, res) => {
    const { companyId, prospectId } = req.params as { companyId: string; prospectId: string };
    assertCompanyAccess(req, companyId);
    const prospect = await svc.getById(companyId, prospectId);
    res.json(prospect);
  });

  router.post("/companies/:companyId/sales/prospects", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const prospect = await svc.create(companyId, req.body);
    res.status(201).json(prospect);
  });

  router.patch("/companies/:companyId/sales/prospects/:prospectId", async (req, res) => {
    const { companyId, prospectId } = req.params as { companyId: string; prospectId: string };
    assertCompanyAccess(req, companyId);
    const prospect = await svc.update(companyId, prospectId, req.body);
    res.json(prospect);
  });

  router.get("/companies/:companyId/sales/prospects/breakdown", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const breakdown = await svc.getStatusBreakdown(companyId);
    res.json(breakdown);
  });

  return router;
}
