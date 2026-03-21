import { Router, type Request, type Response } from "express";
import { eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { subscriptions, authUsers } from "@paperclipai/db";
import { logger } from "../middleware/logger.js";

/**
 * Stripe plan-to-config mapping.
 * In production, price IDs come from Stripe Dashboard.
 */
const PLAN_CONFIG: Record<string, { priceId: string; runLimit: number }> = {
  free: { priceId: "", runLimit: 5 },
  pro: { priceId: process.env.STRIPE_PRO_PRICE_ID ?? "price_pro_placeholder", runLimit: 500 },
  enterprise: { priceId: process.env.STRIPE_ENTERPRISE_PRICE_ID ?? "price_ent_placeholder", runLimit: 999999 },
};

/**
 * Lazily load the Stripe module.
 * Returns a loosely-typed client since stripe is an optional dependency.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getStripeClient(secretKey: string): Promise<any> {
  const mod = await (Function('return import("stripe")')() as Promise<{ default: new (key: string) => unknown }>);
  return new mod.default(secretKey);
}

export function billingRoutes(db: Db) {
  const router = Router();

  /**
   * GET /api/billing/subscription
   * Returns the current user's subscription status.
   */
  router.get("/billing/subscription", async (req: Request, res: Response) => {
    if (req.actor.type !== "board" || !req.actor.userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const sub = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, req.actor.userId))
      .then((rows) => rows[0] ?? null);

    res.json({
      plan: sub?.plan ?? "free",
      status: sub?.status ?? "active",
      agentRunLimit: sub?.agentRunLimit ?? 5,
      currentPeriodEnd: sub?.currentPeriodEnd,
      cancelAtPeriodEnd: sub?.cancelAtPeriodEnd === "true",
    });
  });

  /**
   * POST /api/billing/create-checkout
   * Creates a Stripe Checkout session for upgrading to a paid plan.
   */
  router.post("/billing/create-checkout", async (req: Request, res: Response) => {
    if (req.actor.type !== "board" || !req.actor.userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { plan } = req.body as { plan?: string };
    if (!plan || !PLAN_CONFIG[plan] || plan === "free") {
      res.status(400).json({ error: "Invalid plan. Choose 'pro' or 'enterprise'." });
      return;
    }

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      res.status(503).json({ error: "Stripe not configured" });
      return;
    }

    try {
      const stripeClient = await getStripeClient(stripeKey);

      // Find or create Stripe customer
      let sub = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, req.actor.userId))
        .then((rows) => rows[0] ?? null);

      let stripeCustomerId = sub?.stripeCustomerId;

      if (!stripeCustomerId) {
        const user = await db
          .select()
          .from(authUsers)
          .where(eq(authUsers.id, req.actor.userId))
          .then((rows) => rows[0] ?? null);

        const customer = await stripeClient.customers.create({
          email: user?.email ?? undefined,
          metadata: { userId: req.actor.userId },
        });
        stripeCustomerId = customer.id as string;

        // Upsert subscription record
        if (sub) {
          await db
            .update(subscriptions)
            .set({ stripeCustomerId, updatedAt: new Date() })
            .where(eq(subscriptions.id, sub.id));
        } else {
          await db.insert(subscriptions).values({
            userId: req.actor.userId,
            plan: "free",
            stripeCustomerId,
          });
        }
      }

      const config = PLAN_CONFIG[plan];
      const session = await stripeClient.checkout.sessions.create({
        customer: stripeCustomerId,
        mode: "subscription",
        line_items: [{ price: config.priceId, quantity: 1 }],
        success_url: `${req.headers.origin ?? "http://localhost:5173"}/settings/billing?success=true`,
        cancel_url: `${req.headers.origin ?? "http://localhost:5173"}/settings/billing?canceled=true`,
        metadata: { userId: req.actor.userId, plan },
      });

      res.json({ url: session.url });
    } catch (err) {
      logger.error({ err }, "Failed to create Stripe checkout session");
      res.status(500).json({ error: "Failed to create checkout session" });
    }
  });

  /**
   * POST /api/billing/create-portal
   * Creates a Stripe Customer Portal session for managing the subscription.
   */
  router.post("/billing/create-portal", async (req: Request, res: Response) => {
    if (req.actor.type !== "board" || !req.actor.userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const sub = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, req.actor.userId))
      .then((rows) => rows[0] ?? null);

    if (!sub?.stripeCustomerId) {
      res.status(400).json({ error: "No active subscription found" });
      return;
    }

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      res.status(503).json({ error: "Stripe not configured" });
      return;
    }

    try {
      const stripeClient = await getStripeClient(stripeKey);

      const session = await stripeClient.billingPortal.sessions.create({
        customer: sub.stripeCustomerId,
        return_url: `${req.headers.origin ?? "http://localhost:5173"}/settings/billing`,
      });

      res.json({ url: session.url });
    } catch (err) {
      logger.error({ err }, "Failed to create Stripe portal session");
      res.status(500).json({ error: "Failed to create portal session" });
    }
  });

  return router;
}
