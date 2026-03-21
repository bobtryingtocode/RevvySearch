import { eq, and } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { companySecrets, companySecretVersions } from "@paperclipai/db";
import { logger } from "../middleware/logger.js";
import type { McpConnectorSpec } from "./types.js";

/**
 * Resolved credentials for an MCP connector.
 */
export interface ResolvedCredentials {
  /** Primary access token (e.g., Salesforce OAuth token, Apollo API key) */
  accessToken?: string;
  /** Refresh token for OAuth re-auth flows */
  refreshToken?: string;
  /** All resolved key-value pairs for injection into env or headers */
  env: Record<string, string>;
  /** HTTP headers to inject for SSE/HTTP transports */
  headers: Record<string, string>;
}

/**
 * Credential Resolver
 *
 * Resolves per-tenant secrets from the company_secrets vault and maps them
 * to the format needed by each MCP connector. This provides tenant isolation:
 * each company's connectors use their own API keys/OAuth tokens.
 *
 * Flow:
 *   1. Look up required secrets from the connector spec
 *   2. Resolve each secret from company_secrets + company_secret_versions
 *   3. Return structured credentials for transport injection
 */
export function credentialResolver(db: Db) {
  return {
    /**
     * Resolve credentials for a specific connector + tenant.
     */
    async resolve(
      companyId: string,
      serverType: string,
      spec: McpConnectorSpec | undefined,
    ): Promise<ResolvedCredentials> {
      const result: ResolvedCredentials = {
        env: {},
        headers: {},
      };

      if (!spec?.requiredSecrets.length) return result;

      for (const secretName of spec.requiredSecrets) {
        try {
          const value = await this.getSecretValue(companyId, secretName);
          if (value) {
            result.env[secretName] = value;

            // Map well-known secret patterns to structured fields
            if (secretName.includes("ACCESS_TOKEN") || secretName.includes("API_KEY")) {
              result.accessToken = value;
              result.headers["Authorization"] = `Bearer ${value}`;
            }
            if (secretName.includes("REFRESH_TOKEN")) {
              result.refreshToken = value;
            }
          }
        } catch (err) {
          logger.warn(
            { companyId, serverType, secretName, err },
            "Failed to resolve credential",
          );
        }
      }

      return result;
    },

    /**
     * Look up a secret value from the company_secrets vault.
     * Returns the latest active version's value, or null if not found.
     */
    async getSecretValue(companyId: string, secretName: string): Promise<string | null> {
      // Find the secret record
      const secret = await db
        .select()
        .from(companySecrets)
        .where(
          and(
            eq(companySecrets.companyId, companyId),
            eq(companySecrets.name, secretName),
          ),
        )
        .then((rows) => rows[0] ?? null);

      if (!secret) return null;

      // Get the latest version
      const version = await db
        .select()
        .from(companySecretVersions)
        .where(eq(companySecretVersions.secretId, secret.id))
        .then((rows) => {
          // Return the most recent version
          if (rows.length === 0) return null;
          return rows.sort((a, b) => {
            const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return bTime - aTime;
          })[0];
        });

      if (!version) return null;

      // The value field contains the secret — in production this would be
      // decrypted via a KMS envelope. For now we return the stored value.
      return (version as Record<string, unknown>).value as string | null;
    },

    /**
     * Check whether a company has all required credentials for a connector.
     */
    async hasRequiredCredentials(
      companyId: string,
      spec: McpConnectorSpec,
    ): Promise<{ complete: boolean; missing: string[] }> {
      const missing: string[] = [];

      for (const secretName of spec.requiredSecrets) {
        const value = await this.getSecretValue(companyId, secretName);
        if (!value) missing.push(secretName);
      }

      return { complete: missing.length === 0, missing };
    },
  };
}
