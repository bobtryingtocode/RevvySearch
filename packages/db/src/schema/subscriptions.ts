import { pgTable, text, timestamp, integer, uuid } from "drizzle-orm/pg-core";
import { authUsers } from "./auth.js";

/**
 * Subscription plans and billing status per user.
 * Tracks Stripe customer/subscription IDs and the current plan tier.
 */
export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  plan: text("plan").notNull().default("free"), // 'free' | 'pro' | 'enterprise'
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripePriceId: text("stripe_price_id"),
  status: text("status").notNull().default("active"), // 'active' | 'past_due' | 'canceled' | 'trialing'
  currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  cancelAtPeriodEnd: text("cancel_at_period_end").default("false"),
  agentRunLimit: integer("agent_run_limit").default(5), // free=5, pro=500, enterprise=unlimited
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * OAuth credentials for external tool connections.
 * Each user can connect multiple providers (Salesforce, Gmail, etc.)
 * Tokens are stored encrypted and used by MCP connectors at runtime.
 */
export const userCredentials = pgTable("user_credentials", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(), // 'salesforce' | 'gmail' | 'hubspot' | 'apollo'
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token"),
  tokenType: text("token_type").default("bearer"),
  scope: text("scope"),
  instanceUrl: text("instance_url"), // Salesforce-specific: the org's API URL
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
