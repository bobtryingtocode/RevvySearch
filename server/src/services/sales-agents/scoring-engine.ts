import { eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { salesProspects } from "@paperclipai/db";
import { logger } from "../../middleware/logger.js";

/**
 * Lead Scoring Configuration
 *
 * Weights and thresholds for scoring prospects based on
 * whitespace analysis, technographic signals, and firmographic data.
 */
interface ScoringInput {
  /** Products the prospect currently uses */
  currentProducts?: string[];
  /** Products identified as gaps by whitespace analysis */
  gapProducts?: string[];
  /** Employee count of the prospect's company */
  employeeCount?: number;
  /** Annual revenue in cents */
  annualRevenueCents?: number;
  /** Job title of the contact */
  title?: string;
  /** Recent change events detected for this account */
  changeEvents?: Array<{ type: string; severity: string }>;
  /** Whether the company uses a competitor product */
  usesCompetitor?: boolean;
  /** Engagement signals (email opens, link clicks, etc.) */
  engagementScore?: number;
}

interface ScoringResult {
  finalScore: number;
  reasoning: string;
  factors: Array<{ factor: string; impact: number; description: string }>;
}

/**
 * Calculate a lead score for a prospect based on multiple signals.
 *
 * Scoring model:
 *   - Base: 50
 *   - Competitor displacement: +25
 *   - Whitespace gap: +20
 *   - Change event (high severity): +15
 *   - Decision-maker title: +10
 *   - Ideal company size (100-5000): +10
 *   - Small company (<50): -10
 *   - Engagement bonus: +0-15
 */
export function calculateLeadScore(input: ScoringInput): ScoringResult {
  let score = 50;
  const factors: ScoringResult["factors"] = [];

  // Competitor displacement signal
  if (input.usesCompetitor) {
    score += 25;
    factors.push({
      factor: "competitor_displacement",
      impact: 25,
      description: "Uses a competitor product — high-intent displacement lead",
    });
  }

  // Whitespace gap identified
  if (input.gapProducts && input.gapProducts.length > 0) {
    const impact = Math.min(20, input.gapProducts.length * 7);
    score += impact;
    factors.push({
      factor: "whitespace_gap",
      impact,
      description: `${input.gapProducts.length} product gap(s) identified in current stack`,
    });
  }

  // High-severity change events
  if (input.changeEvents?.length) {
    const highSeverity = input.changeEvents.filter(
      (e) => e.severity === "high" || e.severity === "critical",
    );
    if (highSeverity.length > 0) {
      const impact = Math.min(15, highSeverity.length * 8);
      score += impact;
      factors.push({
        factor: "change_events",
        impact,
        description: `${highSeverity.length} high-severity trigger event(s) detected`,
      });
    }
  }

  // Decision-maker title
  if (input.title) {
    const title = input.title.toLowerCase();
    if (title.includes("cto") || title.includes("ceo") || title.includes("vp") || title.includes("director")) {
      score += 10;
      factors.push({
        factor: "decision_maker",
        impact: 10,
        description: `Title "${input.title}" indicates decision-maker authority`,
      });
    }
  }

  // Company size scoring
  if (input.employeeCount) {
    if (input.employeeCount >= 100 && input.employeeCount <= 5000) {
      score += 10;
      factors.push({
        factor: "ideal_company_size",
        impact: 10,
        description: `${input.employeeCount} employees — ideal customer profile`,
      });
    } else if (input.employeeCount < 50) {
      score -= 10;
      factors.push({
        factor: "small_company",
        impact: -10,
        description: `${input.employeeCount} employees — below ideal company size`,
      });
    }
  }

  // Engagement bonus
  if (input.engagementScore && input.engagementScore > 0) {
    const impact = Math.min(15, Math.round(input.engagementScore * 0.15));
    score += impact;
    factors.push({
      factor: "engagement",
      impact,
      description: `Engagement score of ${input.engagementScore} indicates active interest`,
    });
  }

  const finalScore = Math.min(100, Math.max(0, score));
  const reasoning = factors.map((f) => f.description).join(" | ");

  return { finalScore, reasoning, factors };
}

/**
 * Scoring Engine service — updates prospect scores in the database
 * after agent runs complete.
 */
export function scoringEngine(db: Db) {
  return {
    /**
     * Recalculate and store the score for a specific prospect.
     */
    async scoreProspect(prospectId: string, input: ScoringInput): Promise<ScoringResult> {
      const result = calculateLeadScore(input);

      await db
        .update(salesProspects)
        .set({
          qualificationScore: result.finalScore,
          qualificationReason: result.reasoning,
          updatedAt: new Date(),
        })
        .where(eq(salesProspects.id, prospectId));

      logger.info(
        { prospectId, score: result.finalScore, factorCount: result.factors.length },
        "Prospect score updated",
      );

      return result;
    },

    /**
     * Batch score all prospects for a company.
     * Typically called after a scheduled sweep completes.
     */
    async batchScore(companyId: string): Promise<number> {
      const prospects = await db
        .select()
        .from(salesProspects)
        .where(eq(salesProspects.companyId, companyId));

      let updated = 0;
      for (const prospect of prospects) {
        const enrichment = (prospect.enrichmentData ?? {}) as Record<string, unknown>;
        const result = calculateLeadScore({
          currentProducts: (enrichment.products as string[]) ?? [],
          gapProducts: (enrichment.gapProducts as string[]) ?? [],
          employeeCount: enrichment.employeeCount as number | undefined,
          title: prospect.title ?? undefined,
          usesCompetitor: enrichment.usesCompetitor as boolean | undefined,
        });

        await db
          .update(salesProspects)
          .set({
            qualificationScore: result.finalScore,
            qualificationReason: result.reasoning,
            updatedAt: new Date(),
          })
          .where(eq(salesProspects.id, prospect.id));

        updated++;
      }

      logger.info({ companyId, updated }, "Batch scoring completed");
      return updated;
    },
  };
}
