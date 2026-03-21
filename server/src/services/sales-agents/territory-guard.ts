import { eq, and } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { salesTerritories } from "@paperclipai/db";
import { logger } from "../../middleware/logger.js";

/**
 * A prospect/account record to be checked against territory rules.
 */
interface TerritoryCheckTarget {
  id?: string;
  domain?: string;
  industry?: string;
  annualRevenueCents?: number;
  employeeCount?: number;
  state?: string;
}

/**
 * Territory filter definition (matches the DB jsonb shape).
 */
interface TerritoryFilters {
  industries?: string[];
  states?: string[];
  minRevenue?: number;
  maxRevenue?: number;
  minEmployees?: number;
  maxEmployees?: number;
  excludedAccountIds?: string[];
  excludedDomains?: string[];
  tags?: string[];
}

interface TerritoryRecord {
  id: string;
  name: string;
  isActive: boolean;
  filters: TerritoryFilters;
  type: string;
}

/**
 * Check if an account/prospect matches a single territory rule.
 */
export function isAccountInTerritory(target: TerritoryCheckTarget, territory: TerritoryRecord): boolean {
  const { filters, type } = territory;

  // 1. Blacklist check — excluded IDs always block
  if (target.id && filters.excludedAccountIds?.includes(target.id)) {
    return false;
  }

  // 2. Domain blacklist
  if (target.domain && filters.excludedDomains?.includes(target.domain)) {
    return false;
  }

  // For inclusion territories: target must match ALL specified criteria
  // For exclusion territories: if target matches, it's blocked
  const isInclusion = type === "inclusion";
  let matches = true;

  // 3. Industry filter
  if (filters.industries?.length && target.industry) {
    const industryMatch = filters.industries.some(
      (i) => i.toLowerCase() === target.industry!.toLowerCase(),
    );
    if (!industryMatch) matches = false;
  }

  // 4. State/region filter
  if (filters.states?.length && target.state) {
    const stateMatch = filters.states.some(
      (s) => s.toLowerCase() === target.state!.toLowerCase(),
    );
    if (!stateMatch) matches = false;
  }

  // 5. Revenue range
  if (filters.minRevenue && target.annualRevenueCents !== undefined) {
    if (target.annualRevenueCents < filters.minRevenue) matches = false;
  }
  if (filters.maxRevenue && target.annualRevenueCents !== undefined) {
    if (target.annualRevenueCents > filters.maxRevenue) matches = false;
  }

  // 6. Employee count range
  if (filters.minEmployees && target.employeeCount !== undefined) {
    if (target.employeeCount < filters.minEmployees) matches = false;
  }
  if (filters.maxEmployees && target.employeeCount !== undefined) {
    if (target.employeeCount > filters.maxEmployees) matches = false;
  }

  // For inclusion: must match to be allowed
  // For exclusion: if matches, it's blocked
  return isInclusion ? matches : !matches;
}

/**
 * Territory Guard service — loads territories for a company and
 * filters agent results to enforce territory boundaries.
 */
export function territoryGuard(db: Db) {
  return {
    /**
     * Load all active territories for a company.
     */
    async getActiveTerritories(companyId: string): Promise<TerritoryRecord[]> {
      const rows = await db
        .select()
        .from(salesTerritories)
        .where(
          and(
            eq(salesTerritories.companyId, companyId),
            eq(salesTerritories.isActive, true),
          ),
        );

      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        isActive: r.isActive,
        filters: r.filters as TerritoryFilters,
        type: r.type,
      }));
    },

    /**
     * Filter a list of accounts/prospects through all active territory rules.
     * Returns only targets that pass all territory checks.
     */
    async filterByTerritory<T extends TerritoryCheckTarget>(
      companyId: string,
      targets: T[],
    ): Promise<{ allowed: T[]; blocked: T[]; blockedReasons: Map<string, string> }> {
      const territories = await this.getActiveTerritories(companyId);
      const allowed: T[] = [];
      const blocked: T[] = [];
      const blockedReasons = new Map<string, string>();

      for (const target of targets) {
        let isAllowed = true;
        let blockReason = "";

        for (const territory of territories) {
          if (!isAccountInTerritory(target, territory)) {
            isAllowed = false;
            blockReason = `Blocked by territory "${territory.name}" (${territory.type})`;
            break;
          }
        }

        if (isAllowed) {
          allowed.push(target);
        } else {
          blocked.push(target);
          if (target.id) blockedReasons.set(target.id, blockReason);
        }
      }

      logger.info(
        { companyId, total: targets.length, allowed: allowed.length, blocked: blocked.length },
        "Territory filter applied",
      );

      return { allowed, blocked, blockedReasons };
    },

    /**
     * Generate territory instructions for agent system prompts.
     * Injected into the agent context so the LLM respects boundaries.
     */
    async getTerritoryInstructions(companyId: string): Promise<string> {
      const territories = await this.getActiveTerritories(companyId);

      if (territories.length === 0) {
        return "No territory restrictions are active. You may search all accounts.";
      }

      const rules = territories.map((t) => {
        const parts: string[] = [`Territory "${t.name}" (${t.type}):`];
        if (t.filters.industries?.length) parts.push(`  Industries: ${t.filters.industries.join(", ")}`);
        if (t.filters.states?.length) parts.push(`  Regions: ${t.filters.states.join(", ")}`);
        if (t.filters.minRevenue) parts.push(`  Min Revenue: $${(t.filters.minRevenue / 100).toLocaleString()}`);
        if (t.filters.maxRevenue) parts.push(`  Max Revenue: $${(t.filters.maxRevenue / 100).toLocaleString()}`);
        if (t.filters.excludedAccountIds?.length) parts.push(`  Blacklisted IDs: ${t.filters.excludedAccountIds.length} accounts`);
        if (t.filters.excludedDomains?.length) parts.push(`  Blacklisted Domains: ${t.filters.excludedDomains.join(", ")}`);
        return parts.join("\n");
      });

      return [
        "TERRITORY RULES — You must respect these boundaries:",
        ...rules,
        "",
        "If a tool returns an account outside these territories, IGNORE IT.",
        "Never contact, enrich, or create leads for blacklisted accounts.",
      ].join("\n");
    },
  };
}
