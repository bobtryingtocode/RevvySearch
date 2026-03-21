import type { RequestHandler } from "express";
import { eq, and, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { subscriptions, salesAgentRuns } from "@paperclipai/db";

/**
 * Plan limits for agent runs per billing period.
 */
const PLAN_LIMITS: Record<string, number> = {
  free: 5,
  pro: 500,
  enterprise: Infinity,
};

/**
 * Subscription guard middleware factory.
 *
 * Checks the current user's subscription plan and enforces agent run limits.
 * Used on sales-agent execution endpoints to gate access behind the paywall.
 *
 * If the user has exceeded their plan's agent run limit for the current
 * billing period, the request is rejected with a 402 Payment Required.
 */
export function subscriptionGuard(db: Db): RequestHandler {
  return async (req, res, next) => {
    // Only guard board users (agents bypass subscription checks)
    if (req.actor.type !== "board" || !req.actor.userId) {
      next();
      return;
    }

    const userId = req.actor.userId;

    try {
      // Look up the user's subscription
      const sub = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, userId))
        .then((rows) => rows[0] ?? null);

      // Default to free plan if no subscription record
      const plan = sub?.plan ?? "free";
      const limit = PLAN_LIMITS[plan] ?? PLAN_LIMITS.free;

      // Enterprise = unlimited
      if (limit === Infinity) {
        next();
        return;
      }

      // Count agent runs this billing period (default: current calendar month)
      const periodStart = sub?.currentPeriodStart ?? getMonthStart();
      const companyId = extractCompanyId(req);

      if (!companyId) {
        next();
        return;
      }

      const [result] = await db
        .select({ count: sql<number>`count(*)` })
        .from(salesAgentRuns)
        .where(
          and(
            eq(salesAgentRuns.companyId, companyId),
            sql`${salesAgentRuns.createdAt} >= ${periodStart}`,
          ),
        );

      const runCount = Number(result?.count ?? 0);

      if (runCount >= limit) {
        res.status(402).json({
          error: "Plan limit reached",
          message: `Your ${plan} plan allows ${limit} agent runs per billing period. You've used ${runCount}. Please upgrade to continue.`,
          plan,
          limit,
          used: runCount,
          upgradeUrl: "/settings/billing",
        });
        return;
      }

      // Attach plan info to request for downstream use
      (req as unknown as Record<string, unknown>).subscription = {
        plan,
        limit,
        used: runCount,
        remaining: limit - runCount,
      };

      next();
    } catch (err) {
      // Don't block on subscription check failures — log and pass through
      console.error("Subscription guard error:", err);
      next();
    }
  };
}

function getMonthStart(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function extractCompanyId(req: { params: Record<string, unknown> }): string | undefined {
  const val = req.params.companyId;
  return typeof val === "string" ? val : undefined;
}
