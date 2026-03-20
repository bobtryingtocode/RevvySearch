import { logger } from "../../middleware/logger.js";

/**
 * Cross-agent memory graph for sharing context between specialized sales agents.
 *
 * Stores entities (accounts, prospects, events) and their relationships
 * so that agents can build on each other's discoveries. For example,
 * the Change Agent can detect a leadership change and the Prospect Agent
 * can use that context when qualifying leads at the same company.
 *
 * Phase 1: In-memory implementation with Map-based storage.
 * Phase 2: Will be backed by pgvector for semantic search.
 */

export interface MemoryEntity {
  id: string;
  type: "account" | "prospect" | "opportunity" | "event" | "insight";
  name: string;
  data: Record<string, unknown>;
  source: string; // which agent created this
  timestamp: Date;
  companyId: string;
}

export interface MemoryRelation {
  fromId: string;
  toId: string;
  relationType: string;
  metadata?: Record<string, unknown>;
}

export class MemoryGraph {
  private entities = new Map<string, MemoryEntity>();
  private relations: MemoryRelation[] = [];
  private companyIndex = new Map<string, Set<string>>(); // companyId -> entityIds

  /**
   * Add or update an entity in the memory graph.
   */
  upsert(entity: MemoryEntity): void {
    this.entities.set(entity.id, entity);

    if (!this.companyIndex.has(entity.companyId)) {
      this.companyIndex.set(entity.companyId, new Set());
    }
    this.companyIndex.get(entity.companyId)!.add(entity.id);
  }

  /**
   * Add a relationship between two entities.
   */
  addRelation(relation: MemoryRelation): void {
    this.relations.push(relation);
  }

  /**
   * Get an entity by ID.
   */
  get(id: string): MemoryEntity | undefined {
    return this.entities.get(id);
  }

  /**
   * Get all entities of a specific type for a company.
   */
  getByType(companyId: string, type: MemoryEntity["type"]): MemoryEntity[] {
    const entityIds = this.companyIndex.get(companyId);
    if (!entityIds) return [];

    const results: MemoryEntity[] = [];
    for (const id of entityIds) {
      const entity = this.entities.get(id);
      if (entity && entity.type === type) {
        results.push(entity);
      }
    }
    return results;
  }

  /**
   * Get related entities for a given entity.
   */
  getRelated(entityId: string): Array<{ entity: MemoryEntity; relation: MemoryRelation }> {
    const results: Array<{ entity: MemoryEntity; relation: MemoryRelation }> = [];

    for (const relation of this.relations) {
      if (relation.fromId === entityId) {
        const entity = this.entities.get(relation.toId);
        if (entity) results.push({ entity, relation });
      } else if (relation.toId === entityId) {
        const entity = this.entities.get(relation.fromId);
        if (entity) results.push({ entity, relation });
      }
    }

    return results;
  }

  /**
   * Search entities by keyword (simple text match on name and data).
   */
  search(companyId: string, query: string): MemoryEntity[] {
    const lower = query.toLowerCase();
    const entityIds = this.companyIndex.get(companyId);
    if (!entityIds) return [];

    const results: MemoryEntity[] = [];
    for (const id of entityIds) {
      const entity = this.entities.get(id);
      if (!entity) continue;

      if (
        entity.name.toLowerCase().includes(lower) ||
        JSON.stringify(entity.data).toLowerCase().includes(lower)
      ) {
        results.push(entity);
      }
    }
    return results;
  }

  /**
   * Clear all data for a company (used during tenant cleanup).
   */
  clearCompany(companyId: string): void {
    const entityIds = this.companyIndex.get(companyId);
    if (!entityIds) return;

    for (const id of entityIds) {
      this.entities.delete(id);
    }
    this.relations = this.relations.filter(
      (r) => !entityIds.has(r.fromId) && !entityIds.has(r.toId),
    );
    this.companyIndex.delete(companyId);

    logger.info({ companyId }, "Memory graph cleared for company");
  }

  /**
   * Get stats for monitoring.
   */
  stats(companyId?: string): { entities: number; relations: number } {
    if (companyId) {
      return {
        entities: this.companyIndex.get(companyId)?.size ?? 0,
        relations: this.relations.filter((r) => {
          const ids = this.companyIndex.get(companyId);
          return ids && (ids.has(r.fromId) || ids.has(r.toId));
        }).length,
      };
    }
    return {
      entities: this.entities.size,
      relations: this.relations.length,
    };
  }
}

/** Singleton memory graph instance */
export const salesMemoryGraph = new MemoryGraph();
