import { Router, type Request, type Response } from "express";
import { eq, and, desc } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { salesTerritories } from "@paperclipai/db";

export function salesTerritoryRoutes(db: Db) {
  const router = Router();
  const base = "/companies/:companyId/sales/territories";

  /**
   * GET /api/companies/:companyId/sales/territories
   */
  router.get(base, async (req: Request, res: Response) => {
    const companyId = req.params.companyId as string;
    const rows = await db
      .select()
      .from(salesTerritories)
      .where(eq(salesTerritories.companyId, companyId))
      .orderBy(desc(salesTerritories.updatedAt));
    res.json(rows);
  });

  /**
   * POST /api/companies/:companyId/sales/territories
   */
  router.post(base, async (req: Request, res: Response) => {
    const companyId = req.params.companyId as string;
    const { name, filters, type, isActive } = req.body;

    const [row] = await db
      .insert(salesTerritories)
      .values({
        companyId,
        name,
        filters: filters ?? {},
        type: type ?? "inclusion",
        isActive: isActive ?? true,
      })
      .returning();

    res.status(201).json(row);
  });

  /**
   * PUT /api/companies/:companyId/sales/territories/:id
   */
  router.put(`${base}/:id`, async (req: Request, res: Response) => {
    const companyId = req.params.companyId as string;
    const id = req.params.id as string;
    const { name, filters, type, isActive } = req.body;

    const [row] = await db
      .update(salesTerritories)
      .set({
        ...(name !== undefined && { name }),
        ...(filters !== undefined && { filters }),
        ...(type !== undefined && { type }),
        ...(isActive !== undefined && { isActive }),
        updatedAt: new Date(),
      })
      .where(and(eq(salesTerritories.id, id), eq(salesTerritories.companyId, companyId)))
      .returning();

    if (!row) {
      res.status(404).json({ error: "Territory not found" });
      return;
    }
    res.json(row);
  });

  /**
   * DELETE /api/companies/:companyId/sales/territories/:id
   */
  router.delete(`${base}/:id`, async (req: Request, res: Response) => {
    const companyId = req.params.companyId as string;
    const id = req.params.id as string;

    const [row] = await db
      .delete(salesTerritories)
      .where(and(eq(salesTerritories.id, id), eq(salesTerritories.companyId, companyId)))
      .returning();

    if (!row) {
      res.status(404).json({ error: "Territory not found" });
      return;
    }
    res.json(row);
  });

  return router;
}
