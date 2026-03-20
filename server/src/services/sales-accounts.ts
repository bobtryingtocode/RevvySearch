import { and, eq, gte, sql, desc, ilike } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { salesAccounts } from "@paperclipai/db";
import { notFound } from "../errors.js";

export function salesAccountService(db: Db) {
  return {
    async list(companyId: string, opts?: { territory?: string; minHealth?: number; search?: string; limit?: number }) {
      const conditions = [eq(salesAccounts.companyId, companyId)];
      if (opts?.territory) conditions.push(eq(salesAccounts.territory, opts.territory));
      if (opts?.minHealth != null) conditions.push(gte(salesAccounts.healthScore, opts.minHealth));
      if (opts?.search) conditions.push(ilike(salesAccounts.name, `%${opts.search}%`));

      return db
        .select()
        .from(salesAccounts)
        .where(and(...conditions))
        .orderBy(desc(salesAccounts.updatedAt))
        .limit(opts?.limit ?? 100);
    },

    async getById(companyId: string, accountId: string) {
      const row = await db
        .select()
        .from(salesAccounts)
        .where(and(eq(salesAccounts.id, accountId), eq(salesAccounts.companyId, companyId)))
        .then((rows) => rows[0] ?? null);

      if (!row) throw notFound("Sales account not found");
      return row;
    },

    async create(companyId: string, data: {
      name: string;
      domain?: string;
      industry?: string;
      employeeCount?: number;
      annualRevenueCents?: number;
      territory?: string;
      crmSource?: string;
      externalId?: string;
      installedProducts?: string[];
      metadata?: Record<string, unknown>;
    }) {
      const [row] = await db
        .insert(salesAccounts)
        .values({ companyId, ...data })
        .returning();
      return row;
    },

    async update(companyId: string, accountId: string, data: Partial<{
      name: string;
      domain: string;
      industry: string;
      employeeCount: number;
      annualRevenueCents: number;
      healthScore: number;
      territory: string;
      installedProducts: string[];
      metadata: Record<string, unknown>;
    }>) {
      const [row] = await db
        .update(salesAccounts)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(salesAccounts.id, accountId), eq(salesAccounts.companyId, companyId)))
        .returning();
      if (!row) throw notFound("Sales account not found");
      return row;
    },

    async delete(companyId: string, accountId: string) {
      const [row] = await db
        .delete(salesAccounts)
        .where(and(eq(salesAccounts.id, accountId), eq(salesAccounts.companyId, companyId)))
        .returning();
      if (!row) throw notFound("Sales account not found");
      return row;
    },

    async getTerritories(companyId: string) {
      const rows = await db
        .select({
          territory: salesAccounts.territory,
          count: sql<number>`count(*)`,
        })
        .from(salesAccounts)
        .where(eq(salesAccounts.companyId, companyId))
        .groupBy(salesAccounts.territory);
      return rows;
    },
  };
}
