import { and, eq, sql, desc } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { salesOpportunities } from "@paperclipai/db";
import { notFound } from "../errors.js";
import type { OpportunityStage } from "@paperclipai/shared";

export function salesOpportunityService(db: Db) {
  return {
    async list(companyId: string, opts?: {
      stage?: OpportunityStage;
      accountId?: string;
      limit?: number;
    }) {
      const conditions = [eq(salesOpportunities.companyId, companyId)];
      if (opts?.stage) conditions.push(eq(salesOpportunities.stage, opts.stage));
      if (opts?.accountId) conditions.push(eq(salesOpportunities.accountId, opts.accountId));

      return db
        .select()
        .from(salesOpportunities)
        .where(and(...conditions))
        .orderBy(desc(salesOpportunities.updatedAt))
        .limit(opts?.limit ?? 100);
    },

    async getById(companyId: string, opportunityId: string) {
      const row = await db
        .select()
        .from(salesOpportunities)
        .where(and(eq(salesOpportunities.id, opportunityId), eq(salesOpportunities.companyId, companyId)))
        .then((rows) => rows[0] ?? null);

      if (!row) throw notFound("Opportunity not found");
      return row;
    },

    async create(companyId: string, data: {
      accountId?: string;
      name: string;
      stage?: OpportunityStage;
      valueCents?: number;
      probability?: number;
      expectedCloseDate?: Date;
      metadata?: Record<string, unknown>;
    }) {
      const [row] = await db
        .insert(salesOpportunities)
        .values({ companyId, ...data })
        .returning();
      return row;
    },

    async update(companyId: string, opportunityId: string, data: Partial<{
      name: string;
      stage: OpportunityStage;
      valueCents: number;
      probability: number;
      expectedCloseDate: Date;
      riskFlags: string[];
      nextBestAction: string;
      metadata: Record<string, unknown>;
    }>) {
      const [row] = await db
        .update(salesOpportunities)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(salesOpportunities.id, opportunityId), eq(salesOpportunities.companyId, companyId)))
        .returning();
      if (!row) throw notFound("Opportunity not found");
      return row;
    },

    async getStageBreakdown(companyId: string) {
      return db
        .select({
          stage: salesOpportunities.stage,
          count: sql<number>`count(*)`,
          totalValueCents: sql<number>`coalesce(sum(${salesOpportunities.valueCents}), 0)::int`,
          avgProbability: sql<number>`coalesce(avg(${salesOpportunities.probability}), 0)::int`,
        })
        .from(salesOpportunities)
        .where(eq(salesOpportunities.companyId, companyId))
        .groupBy(salesOpportunities.stage);
    },

    async getPipelineSummary(companyId: string) {
      const [result] = await db
        .select({
          dealCount: sql<number>`count(*)`,
          totalValueCents: sql<number>`coalesce(sum(${salesOpportunities.valueCents}), 0)::int`,
          avgProbability: sql<number>`coalesce(avg(${salesOpportunities.probability}), 0)::int`,
        })
        .from(salesOpportunities)
        .where(
          and(
            eq(salesOpportunities.companyId, companyId),
            sql`${salesOpportunities.stage} NOT IN ('closed_won', 'closed_lost')`,
          ),
        );
      return result;
    },
  };
}
