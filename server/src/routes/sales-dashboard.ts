import { Router } from "express";
import type { Db } from "@paperclipai/db";
import { salesDashboardService } from "../services/sales-dashboard.js";
import { assertCompanyAccess } from "./authz.js";

export function salesDashboardRoutes(db: Db) {
  const router = Router();
  const svc = salesDashboardService(db);

  router.get("/companies/:companyId/sales/dashboard", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const summary = await svc.summary(companyId);
    res.json(summary);
  });

  return router;
}
