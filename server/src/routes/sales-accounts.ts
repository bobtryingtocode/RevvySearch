import { Router } from "express";
import type { Db } from "@paperclipai/db";
import { salesAccountService } from "../services/sales-accounts.js";
import { assertCompanyAccess } from "./authz.js";

export function salesAccountRoutes(db: Db) {
  const router = Router();
  const svc = salesAccountService(db);

  router.get("/companies/:companyId/sales/accounts", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const { territory, minHealth, search, limit } = req.query as Record<string, string>;
    const accounts = await svc.list(companyId, {
      territory,
      minHealth: minHealth ? Number(minHealth) : undefined,
      search,
      limit: limit ? Number(limit) : undefined,
    });
    res.json(accounts);
  });

  router.get("/companies/:companyId/sales/accounts/:accountId", async (req, res) => {
    const { companyId, accountId } = req.params as { companyId: string; accountId: string };
    assertCompanyAccess(req, companyId);
    const account = await svc.getById(companyId, accountId);
    res.json(account);
  });

  router.post("/companies/:companyId/sales/accounts", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const account = await svc.create(companyId, req.body);
    res.status(201).json(account);
  });

  router.patch("/companies/:companyId/sales/accounts/:accountId", async (req, res) => {
    const { companyId, accountId } = req.params as { companyId: string; accountId: string };
    assertCompanyAccess(req, companyId);
    const account = await svc.update(companyId, accountId, req.body);
    res.json(account);
  });

  router.delete("/companies/:companyId/sales/accounts/:accountId", async (req, res) => {
    const { companyId, accountId } = req.params as { companyId: string; accountId: string };
    assertCompanyAccess(req, companyId);
    await svc.delete(companyId, accountId);
    res.json({ ok: true });
  });

  router.get("/companies/:companyId/sales/territories", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const territories = await svc.getTerritories(companyId);
    res.json(territories);
  });

  return router;
}
