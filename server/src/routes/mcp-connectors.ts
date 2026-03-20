import { Router } from "express";
import type { Db } from "@paperclipai/db";
import { mcpConnectorService } from "../services/mcp-connectors.js";
import { connectorManager } from "../mcp/connector-manager.js";
import { assertCompanyAccess } from "./authz.js";

export function mcpConnectorRoutes(db: Db) {
  const router = Router();
  const svc = mcpConnectorService(db);
  const mgr = connectorManager(db);

  router.get("/companies/:companyId/mcp/connectors", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const { category, status } = req.query as Record<string, string>;
    const connectors = await svc.list(companyId, { category, status });
    res.json(connectors);
  });

  router.get("/companies/:companyId/mcp/connectors/:connectorId", async (req, res) => {
    const { companyId, connectorId } = req.params as { companyId: string; connectorId: string };
    assertCompanyAccess(req, companyId);
    const connector = await svc.getById(companyId, connectorId);
    res.json(connector);
  });

  router.post("/companies/:companyId/mcp/connectors", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const connector = await svc.create(companyId, req.body);
    res.status(201).json(connector);
  });

  router.patch("/companies/:companyId/mcp/connectors/:connectorId", async (req, res) => {
    const { companyId, connectorId } = req.params as { companyId: string; connectorId: string };
    assertCompanyAccess(req, companyId);
    const connector = await svc.update(companyId, connectorId, req.body);
    res.json(connector);
  });

  router.delete("/companies/:companyId/mcp/connectors/:connectorId", async (req, res) => {
    const { companyId, connectorId } = req.params as { companyId: string; connectorId: string };
    assertCompanyAccess(req, companyId);
    await svc.delete(companyId, connectorId);
    res.json({ ok: true });
  });

  router.post("/companies/:companyId/mcp/connectors/:connectorId/health-check", async (req, res) => {
    const { companyId, connectorId } = req.params as { companyId: string; connectorId: string };
    assertCompanyAccess(req, companyId);
    const result = await mgr.healthCheck(companyId, connectorId);
    res.json(result);
  });

  router.get("/mcp/specs", async (_req, res) => {
    res.json(svc.getAvailableSpecs());
  });

  router.get("/mcp/specs/by-category", async (_req, res) => {
    res.json(svc.getSpecsByCategory());
  });

  return router;
}
