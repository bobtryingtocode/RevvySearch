import { Router, type Request, type Response } from "express";
import { eq, and } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { userCredentials } from "@paperclipai/db";
import { logger } from "../middleware/logger.js";

/**
 * OAuth provider configuration.
 * Client IDs/secrets are loaded from environment variables.
 */
const OAUTH_PROVIDERS: Record<string, {
  authUrl: string;
  tokenUrl: string;
  scopes: string[];
  clientIdEnv: string;
  clientSecretEnv: string;
}> = {
  salesforce: {
    authUrl: "https://login.salesforce.com/services/oauth2/authorize",
    tokenUrl: "https://login.salesforce.com/services/oauth2/token",
    scopes: ["api", "refresh_token", "full"],
    clientIdEnv: "SALESFORCE_CLIENT_ID",
    clientSecretEnv: "SALESFORCE_CLIENT_SECRET",
  },
  hubspot: {
    authUrl: "https://app.hubspot.com/oauth/authorize",
    tokenUrl: "https://api.hubapi.com/oauth/v1/token",
    scopes: ["crm.objects.contacts.read", "crm.objects.companies.read", "crm.objects.deals.read"],
    clientIdEnv: "HUBSPOT_CLIENT_ID",
    clientSecretEnv: "HUBSPOT_CLIENT_SECRET",
  },
  gmail: {
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scopes: ["https://www.googleapis.com/auth/gmail.modify"],
    clientIdEnv: "GOOGLE_CLIENT_ID",
    clientSecretEnv: "GOOGLE_CLIENT_SECRET",
  },
};

export function oauthConnectRoutes(db: Db) {
  const router = Router();

  /**
   * GET /api/oauth/providers
   * Lists available OAuth providers and their connection status for the current user.
   */
  router.get("/oauth/providers", async (req: Request, res: Response) => {
    if (req.actor.type !== "board" || !req.actor.userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const connected = await db
      .select({ provider: userCredentials.provider, expiresAt: userCredentials.expiresAt })
      .from(userCredentials)
      .where(eq(userCredentials.userId, req.actor.userId));

    const connectedMap = new Map(connected.map((c) => [c.provider, c]));

    const providers = Object.entries(OAUTH_PROVIDERS).map(([id, config]) => ({
      id,
      name: id.charAt(0).toUpperCase() + id.slice(1),
      connected: connectedMap.has(id),
      expiresAt: connectedMap.get(id)?.expiresAt ?? null,
      configured: Boolean(process.env[config.clientIdEnv]),
    }));

    // Add API-key providers (no OAuth flow needed)
    providers.push({
      id: "apollo",
      name: "Apollo.io",
      connected: connectedMap.has("apollo"),
      expiresAt: null,
      configured: true, // API key based, always configurable
    });

    res.json(providers);
  });

  /**
   * GET /api/oauth/connect/:provider
   * Initiates the OAuth flow by redirecting to the provider's authorization URL.
   */
  router.get("/oauth/connect/:provider", (req: Request, res: Response) => {
    const provider = req.params.provider as string;
    const config = OAUTH_PROVIDERS[provider];

    if (!config) {
      res.status(400).json({ error: `Unknown OAuth provider: ${provider}` });
      return;
    }

    const clientId = process.env[config.clientIdEnv];
    if (!clientId) {
      res.status(503).json({ error: `${provider} OAuth not configured. Set ${config.clientIdEnv}.` });
      return;
    }

    const redirectUri = `${req.protocol}://${req.get("host")}/api/oauth/callback/${provider}`;

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: config.scopes.join(" "),
      state: req.actor.type === "board" ? req.actor.userId ?? "" : "",
    });

    // Salesforce needs prompt=consent for refresh tokens
    if (provider === "salesforce") {
      params.set("prompt", "consent");
    }

    // Gmail/Google needs access_type=offline for refresh tokens
    if (provider === "gmail") {
      params.set("access_type", "offline");
      params.set("prompt", "consent");
    }

    res.redirect(`${config.authUrl}?${params.toString()}`);
  });

  /**
   * GET /api/oauth/callback/:provider
   * Handles the OAuth callback, exchanges code for tokens, and stores them.
   */
  router.get("/oauth/callback/:provider", async (req: Request, res: Response) => {
    const provider = req.params.provider as string;
    const { code, state: userId } = req.query as { code?: string; state?: string };
    const config = OAUTH_PROVIDERS[provider];

    if (!config || !code || !userId) {
      res.status(400).json({ error: "Invalid callback" });
      return;
    }

    const clientId = process.env[config.clientIdEnv];
    const clientSecret = process.env[config.clientSecretEnv];
    if (!clientId || !clientSecret) {
      res.status(503).json({ error: `${provider} OAuth not configured` });
      return;
    }

    const redirectUri = `${req.protocol}://${req.get("host")}/api/oauth/callback/${provider}`;

    try {
      // Exchange authorization code for tokens
      const tokenResponse = await fetch(config.tokenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
        }),
      });

      if (!tokenResponse.ok) {
        const error = await tokenResponse.text();
        logger.error({ provider, error }, "OAuth token exchange failed");
        res.redirect(`/settings/connections?error=token_exchange_failed`);
        return;
      }

      const tokens = (await tokenResponse.json()) as Record<string, unknown>;

      // Upsert credentials
      const existing = await db
        .select()
        .from(userCredentials)
        .where(
          and(
            eq(userCredentials.userId, userId),
            eq(userCredentials.provider, provider),
          ),
        )
        .then((rows) => rows[0] ?? null);

      const credData = {
        accessToken: tokens.access_token as string,
        refreshToken: (tokens.refresh_token as string) ?? null,
        tokenType: (tokens.token_type as string) ?? "bearer",
        scope: (tokens.scope as string) ?? null,
        instanceUrl: (tokens.instance_url as string) ?? null, // Salesforce returns this
        expiresAt: tokens.expires_in
          ? new Date(Date.now() + (tokens.expires_in as number) * 1000)
          : null,
        updatedAt: new Date(),
      };

      if (existing) {
        await db
          .update(userCredentials)
          .set(credData)
          .where(eq(userCredentials.id, existing.id));
      } else {
        await db.insert(userCredentials).values({
          userId,
          provider,
          ...credData,
        });
      }

      logger.info({ userId, provider }, "OAuth credentials stored");
      res.redirect(`/settings/connections?connected=${provider}`);
    } catch (err) {
      logger.error({ provider, err }, "OAuth callback failed");
      res.redirect(`/settings/connections?error=callback_failed`);
    }
  });

  /**
   * POST /api/oauth/api-key/:provider
   * Stores an API key directly (for non-OAuth providers like Apollo).
   */
  router.post("/oauth/api-key/:provider", async (req: Request, res: Response) => {
    if (req.actor.type !== "board" || !req.actor.userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const provider = req.params.provider as string;
    const { apiKey } = req.body as { apiKey?: string };

    if (!apiKey) {
      res.status(400).json({ error: "apiKey is required" });
      return;
    }

    const existing = await db
      .select()
      .from(userCredentials)
      .where(
        and(
          eq(userCredentials.userId, req.actor.userId),
          eq(userCredentials.provider, provider),
        ),
      )
      .then((rows) => rows[0] ?? null);

    if (existing) {
      await db
        .update(userCredentials)
        .set({ accessToken: apiKey, updatedAt: new Date() })
        .where(eq(userCredentials.id, existing.id));
    } else {
      await db.insert(userCredentials).values({
        userId: req.actor.userId,
        provider,
        accessToken: apiKey,
      });
    }

    res.json({ success: true, provider });
  });

  /**
   * DELETE /api/oauth/disconnect/:provider
   * Removes stored credentials for a provider.
   */
  router.delete("/oauth/disconnect/:provider", async (req: Request, res: Response) => {
    if (req.actor.type !== "board" || !req.actor.userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const provider = req.params.provider as string;

    const [deleted] = await db
      .delete(userCredentials)
      .where(
        and(
          eq(userCredentials.userId, req.actor.userId),
          eq(userCredentials.provider, provider),
        ),
      )
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "No connection found" });
      return;
    }

    res.json({ success: true, provider });
  });

  return router;
}
