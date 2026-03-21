import { Router, type Request, type Response } from "express";
import { eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { subscriptions } from "@paperclipai/db";
import { logger } from "../middleware/logger.js";

/**
 * Plan limits by plan name.
 */
const PLAN_RUN_LIMITS: Record<string, number> = {
  free: 5,
  pro: 500,
  enterprise: 999999,
};

/**
 * Lazily load and cache the Stripe module.
 * Returns null if stripe is not installed.
 */
async function getStripe(secretKey: string) {
  try {
    const mod = await (Function('return import("stripe")')() as Promise<{ default: new (key: string) => Record<string, unknown> }>);
    return new mod.default(secretKey);
  } catch {
    return null;
  }
}

export function stripeWebhookRoutes(db: Db) {
  const router = Router();

  /**
   * POST /api/webhooks/stripe
   *
   * Handles Stripe webhook events:
   *   - checkout.session.completed  → Activate subscription
   *   - invoice.paid               → Renew billing period
   *   - invoice.payment_failed     → Mark as past_due
   *   - customer.subscription.updated → Plan changes
   *   - customer.subscription.deleted → Cancellation
   */
  router.post("/webhooks/stripe", async (req: Request, res: Response) => {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!stripeKey || !webhookSecret) {
      res.status(503).json({ error: "Stripe not configured" });
      return;
    }

    const sig = req.headers["stripe-signature"] as string | undefined;
    const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;

    if (!sig || !rawBody) {
      res.status(400).json({ error: "Missing signature or body" });
      return;
    }

    // Verify webhook signature using HMAC
    let event: { type: string; id: string; data: { object: Record<string, unknown> } };
    try {
      const stripe = await getStripe(stripeKey);
      if (stripe && typeof (stripe as Record<string, unknown>).webhooks === "object") {
        const webhooks = (stripe as Record<string, { constructEvent: (body: Buffer, sig: string, secret: string) => unknown }>).webhooks;
        event = webhooks.constructEvent(rawBody, sig, webhookSecret) as typeof event;
      } else {
        // Fallback: parse raw body without SDK verification (dev only)
        event = JSON.parse(rawBody.toString()) as typeof event;
        logger.warn("Stripe SDK not available — webhook signature NOT verified");
      }
    } catch (err) {
      logger.warn({ err }, "Stripe webhook signature verification failed");
      res.status(400).json({ error: "Invalid signature" });
      return;
    }

    logger.info({ type: event.type, id: event.id }, "Stripe webhook received");

    try {
      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object;
          const userId = (session.metadata as Record<string, string> | undefined)?.userId;
          const plan = (session.metadata as Record<string, string> | undefined)?.plan ?? "pro";
          const stripeSubscriptionId = session.subscription as string;

          if (userId) {
            await db
              .update(subscriptions)
              .set({
                plan,
                stripeSubscriptionId,
                status: "active",
                agentRunLimit: PLAN_RUN_LIMITS[plan] ?? PLAN_RUN_LIMITS.pro,
                currentPeriodStart: new Date(),
                currentPeriodEnd: getNextMonth(),
                updatedAt: new Date(),
              })
              .where(eq(subscriptions.userId, userId));

            logger.info({ userId, plan }, "Subscription activated via checkout");
          }
          break;
        }

        case "invoice.paid": {
          const invoice = event.data.object;
          const stripeSubscriptionId = invoice.subscription as string;

          if (stripeSubscriptionId) {
            await db
              .update(subscriptions)
              .set({
                status: "active",
                currentPeriodStart: new Date(),
                currentPeriodEnd: getNextMonth(),
                updatedAt: new Date(),
              })
              .where(eq(subscriptions.stripeSubscriptionId, stripeSubscriptionId));
          }
          break;
        }

        case "invoice.payment_failed": {
          const invoice = event.data.object;
          const stripeSubscriptionId = invoice.subscription as string;

          if (stripeSubscriptionId) {
            await db
              .update(subscriptions)
              .set({ status: "past_due", updatedAt: new Date() })
              .where(eq(subscriptions.stripeSubscriptionId, stripeSubscriptionId));

            logger.warn({ stripeSubscriptionId }, "Payment failed — subscription past due");
          }
          break;
        }

        case "customer.subscription.updated": {
          const subscription = event.data.object;
          const stripeSubscriptionId = subscription.id as string;
          const cancelAtPeriodEnd = subscription.cancel_at_period_end as boolean;

          await db
            .update(subscriptions)
            .set({
              cancelAtPeriodEnd: cancelAtPeriodEnd ? "true" : "false",
              updatedAt: new Date(),
            })
            .where(eq(subscriptions.stripeSubscriptionId, stripeSubscriptionId));
          break;
        }

        case "customer.subscription.deleted": {
          const subscription = event.data.object;
          const stripeSubscriptionId = subscription.id as string;

          await db
            .update(subscriptions)
            .set({
              plan: "free",
              status: "canceled",
              agentRunLimit: PLAN_RUN_LIMITS.free,
              updatedAt: new Date(),
            })
            .where(eq(subscriptions.stripeSubscriptionId, stripeSubscriptionId));

          logger.info({ stripeSubscriptionId }, "Subscription canceled — downgraded to free");
          break;
        }

        default:
          logger.debug({ type: event.type }, "Unhandled Stripe webhook event");
      }

      res.json({ received: true });
    } catch (err) {
      logger.error({ err, type: event.type }, "Error processing Stripe webhook");
      res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  return router;
}

function getNextMonth(): Date {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d;
}
