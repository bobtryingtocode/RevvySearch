import { Router, type Request, type Response } from "express";
import { desc, sql, eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { salesAgentRuns, mcpConnectors, subscriptions, authUsers } from "@paperclipai/db";
import { CONNECTOR_SPECS } from "../mcp/connectors/index.js";
import { logger } from "../middleware/logger.js";

export function adminRoutes(db: Db) {
  const router = Router();

  /**
   * GET /api/admin/system-health
   * Returns system-wide health status for MCP sidecars and agent activity.
   * Requires instance admin access.
   */
  router.get("/admin/system-health", async (req: Request, res: Response) => {
    if (req.actor.type !== "board" || !(req.actor as Record<string, unknown>).isInstanceAdmin) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }

    try {
      // Recent agent runs across all tenants
      const recentRuns = await db
        .select()
        .from(salesAgentRuns)
        .orderBy(desc(salesAgentRuns.createdAt))
        .limit(50);

      // Run statistics
      const [runStats] = await db
        .select({
          total: sql<number>`count(*)`,
          running: sql<number>`count(*) filter (where ${salesAgentRuns.status} = 'running')`,
          failed: sql<number>`count(*) filter (where ${salesAgentRuns.status} = 'failed')`,
          avgDurationMs: sql<number>`avg(${salesAgentRuns.durationMs})`,
        })
        .from(salesAgentRuns);

      // MCP sidecar health checks
      const mcpStatus = await Promise.all(
        Object.keys(CONNECTOR_SPECS).map(async (serverType) => {
          const envKey = `MCP_${serverType.toUpperCase()}_URL`;
          const url = process.env[envKey];

          if (!url) {
            return { serverType, status: "not_configured", url: null };
          }

          try {
            const healthUrl = new URL(url).origin + "/health";
            const response = await fetch(healthUrl, {
              signal: AbortSignal.timeout(5000),
            });
            const data = await response.json();
            return { serverType, status: response.ok ? "online" : "unhealthy", url, details: data };
          } catch {
            return { serverType, status: "offline", url };
          }
        }),
      );

      // Subscription summary
      const [subStats] = await db
        .select({
          total: sql<number>`count(*)`,
          free: sql<number>`count(*) filter (where ${subscriptions.plan} = 'free')`,
          pro: sql<number>`count(*) filter (where ${subscriptions.plan} = 'pro')`,
          enterprise: sql<number>`count(*) filter (where ${subscriptions.plan} = 'enterprise')`,
          pastDue: sql<number>`count(*) filter (where ${subscriptions.status} = 'past_due')`,
        })
        .from(subscriptions);

      res.json({
        agentRuns: {
          recent: recentRuns,
          stats: runStats,
        },
        mcpSidecars: mcpStatus,
        subscriptions: subStats,
      });
    } catch (err) {
      logger.error({ err }, "Admin system health check failed");
      res.status(500).json({ error: "Health check failed" });
    }
  });

  /**
   * GET /api/admin/users
   * Lists all users with their subscription and run activity.
   */
  router.get("/admin/users", async (req: Request, res: Response) => {
    if (req.actor.type !== "board" || !(req.actor as Record<string, unknown>).isInstanceAdmin) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }

    const users = await db
      .select({
        id: authUsers.id,
        email: authUsers.email,
        name: authUsers.name,
        plan: subscriptions.plan,
        status: subscriptions.status,
        createdAt: authUsers.createdAt,
      })
      .from(authUsers)
      .leftJoin(subscriptions, eq(authUsers.id, subscriptions.userId))
      .limit(100);

    res.json(users);
  });

  return router;
}
