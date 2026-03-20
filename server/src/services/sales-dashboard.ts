import { and, eq, gte, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import {
  salesAccounts,
  salesProspects,
  salesOpportunities,
  salesWhitespaceAnalyses,
  salesChangeEvents,
  salesAgentRuns,
} from "@paperclipai/db";
import type { SalesDashboardSummary } from "@paperclipai/shared";

export function salesDashboardService(db: Db) {
  return {
    async summary(companyId: string): Promise<SalesDashboardSummary> {
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const weekStart = new Date(now);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      // Account metrics
      const [accountMetrics] = await db
        .select({
          total: sql<number>`count(*)`,
          healthy: sql<number>`count(*) filter (where ${salesAccounts.healthScore} >= 70)`,
          atRisk: sql<number>`count(*) filter (where ${salesAccounts.healthScore} < 40)`,
          newThisMonth: sql<number>`count(*) filter (where ${salesAccounts.createdAt} >= ${monthStart})`,
        })
        .from(salesAccounts)
        .where(eq(salesAccounts.companyId, companyId));

      // Prospect metrics
      const [prospectMetrics] = await db
        .select({
          total: sql<number>`count(*)`,
          qualified: sql<number>`count(*) filter (where ${salesProspects.status} = 'qualified')`,
          contacted: sql<number>`count(*) filter (where ${salesProspects.status} = 'contacted')`,
          newThisWeek: sql<number>`count(*) filter (where ${salesProspects.createdAt} >= ${weekStart})`,
        })
        .from(salesProspects)
        .where(eq(salesProspects.companyId, companyId));

      // Pipeline metrics
      const [pipelineMetrics] = await db
        .select({
          totalValueCents: sql<number>`coalesce(sum(${salesOpportunities.valueCents}), 0)::int`,
          dealCount: sql<number>`count(*)`,
          avgProbability: sql<number>`coalesce(avg(${salesOpportunities.probability}), 0)::int`,
        })
        .from(salesOpportunities)
        .where(
          and(
            eq(salesOpportunities.companyId, companyId),
            sql`${salesOpportunities.stage} NOT IN ('closed_won', 'closed_lost')`,
          ),
        );

      const stageRows = await db
        .select({
          stage: salesOpportunities.stage,
          count: sql<number>`count(*)`,
        })
        .from(salesOpportunities)
        .where(eq(salesOpportunities.companyId, companyId))
        .groupBy(salesOpportunities.stage);

      const stageBreakdown: Record<string, number> = {};
      for (const row of stageRows) {
        stageBreakdown[row.stage] = Number(row.count);
      }

      // Whitespace metrics
      const [whitespaceMetrics] = await db
        .select({
          totalRevenuePotentialCents: sql<number>`coalesce(sum(${salesWhitespaceAnalyses.revenuePotentialCents}), 0)::int`,
          accountsAnalyzed: sql<number>`count(distinct ${salesWhitespaceAnalyses.accountId})`,
        })
        .from(salesWhitespaceAnalyses)
        .where(eq(salesWhitespaceAnalyses.companyId, companyId));

      // Change event metrics
      const [changeMetrics] = await db
        .select({
          unacknowledgedCount: sql<number>`count(*) filter (where ${salesChangeEvents.acknowledged} = 'no')`,
          criticalCount: sql<number>`count(*) filter (where ${salesChangeEvents.severity} = 'critical' and ${salesChangeEvents.acknowledged} = 'no')`,
        })
        .from(salesChangeEvents)
        .where(eq(salesChangeEvents.companyId, companyId));

      // Agent activity metrics
      const [agentMetrics] = await db
        .select({
          runsToday: sql<number>`count(*) filter (where ${salesAgentRuns.startedAt} >= ${todayStart})`,
          runsThisWeek: sql<number>`count(*) filter (where ${salesAgentRuns.startedAt} >= ${weekStart})`,
          avgDurationMs: sql<number>`coalesce(avg(${salesAgentRuns.durationMs}), 0)::int`,
        })
        .from(salesAgentRuns)
        .where(eq(salesAgentRuns.companyId, companyId));

      return {
        companyId,
        accounts: {
          total: Number(accountMetrics.total),
          healthy: Number(accountMetrics.healthy),
          atRisk: Number(accountMetrics.atRisk),
          newThisMonth: Number(accountMetrics.newThisMonth),
        },
        prospects: {
          total: Number(prospectMetrics.total),
          qualified: Number(prospectMetrics.qualified),
          contacted: Number(prospectMetrics.contacted),
          newThisWeek: Number(prospectMetrics.newThisWeek),
        },
        pipeline: {
          totalValueCents: Number(pipelineMetrics.totalValueCents),
          dealCount: Number(pipelineMetrics.dealCount),
          avgProbability: Number(pipelineMetrics.avgProbability),
          stageBreakdown,
        },
        whitespace: {
          totalRevenuePotentialCents: Number(whitespaceMetrics.totalRevenuePotentialCents),
          accountsAnalyzed: Number(whitespaceMetrics.accountsAnalyzed),
          topGapProducts: [],
        },
        changeEvents: {
          unacknowledgedCount: Number(changeMetrics.unacknowledgedCount),
          criticalCount: Number(changeMetrics.criticalCount),
          recentEvents: [],
        },
        agentActivity: {
          runsToday: Number(agentMetrics.runsToday),
          runsThisWeek: Number(agentMetrics.runsThisWeek),
          avgDurationMs: Number(agentMetrics.avgDurationMs),
        },
      };
    },
  };
}
