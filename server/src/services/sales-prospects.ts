import { and, eq, gte, desc, ilike, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { salesProspects } from "@paperclipai/db";
import { notFound } from "../errors.js";
import type { ProspectStatus } from "@paperclipai/shared";

export function salesProspectService(db: Db) {
  return {
    async list(companyId: string, opts?: {
      status?: ProspectStatus;
      accountId?: string;
      minScore?: number;
      search?: string;
      limit?: number;
    }) {
      const conditions = [eq(salesProspects.companyId, companyId)];
      if (opts?.status) conditions.push(eq(salesProspects.status, opts.status));
      if (opts?.accountId) conditions.push(eq(salesProspects.accountId, opts.accountId));
      if (opts?.minScore != null) conditions.push(gte(salesProspects.qualificationScore, opts.minScore));
      if (opts?.search) {
        conditions.push(
          ilike(salesProspects.email, `%${opts.search}%`),
        );
      }

      return db
        .select()
        .from(salesProspects)
        .where(and(...conditions))
        .orderBy(desc(salesProspects.createdAt))
        .limit(opts?.limit ?? 100);
    },

    async getById(companyId: string, prospectId: string) {
      const row = await db
        .select()
        .from(salesProspects)
        .where(and(eq(salesProspects.id, prospectId), eq(salesProspects.companyId, companyId)))
        .then((rows) => rows[0] ?? null);

      if (!row) throw notFound("Prospect not found");
      return row;
    },

    async create(companyId: string, data: {
      accountId?: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      title?: string;
      department?: string;
      qualificationScore?: number;
      qualificationReason?: string;
      status?: ProspectStatus;
      source?: string;
      enrichmentData?: Record<string, unknown>;
      metadata?: Record<string, unknown>;
    }) {
      const [row] = await db
        .insert(salesProspects)
        .values({ companyId, ...data })
        .returning();
      return row;
    },

    async update(companyId: string, prospectId: string, data: Partial<{
      accountId: string;
      firstName: string;
      lastName: string;
      email: string;
      title: string;
      department: string;
      qualificationScore: number;
      qualificationReason: string;
      status: ProspectStatus;
      source: string;
      enrichmentData: Record<string, unknown>;
      metadata: Record<string, unknown>;
    }>) {
      const [row] = await db
        .update(salesProspects)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(salesProspects.id, prospectId), eq(salesProspects.companyId, companyId)))
        .returning();
      if (!row) throw notFound("Prospect not found");
      return row;
    },

    async getStatusBreakdown(companyId: string) {
      return db
        .select({
          status: salesProspects.status,
          count: sql<number>`count(*)`,
        })
        .from(salesProspects)
        .where(eq(salesProspects.companyId, companyId))
        .groupBy(salesProspects.status);
    },
  };
}
