import type { AgentPackage, AgentPackageVertical } from "@paperclipai/shared";
import { saasPackage } from "./saas.js";

/**
 * Registry of all available agent packages by vertical.
 * Each package is a pre-configured bundle of agents, connector requirements,
 * prompt templates, and dashboard views tailored to a specific industry.
 */
export const AGENT_PACKAGES: Record<AgentPackageVertical, AgentPackage> = {
  saas: saasPackage,

  // Phase 2 packages — stubs for now
  insurance: {
    id: "pkg_insurance_v1",
    name: "Insurance Sales Intelligence",
    vertical: "insurance",
    description: "Pre-configured for insurance carriers and brokers. Includes NAIC data, policy renewal tracking, and carrier appointment monitoring.",
    agents: [],
    connectorRequirements: [],
  },
  manufacturing: {
    id: "pkg_manufacturing_v1",
    name: "Manufacturing Sales Intelligence",
    vertical: "manufacturing",
    description: "Pre-configured for manufacturing companies. Includes supply chain signals, plant expansion tracking, and ERP integration.",
    agents: [],
    connectorRequirements: [],
  },
  construction: {
    id: "pkg_construction_v1",
    name: "Construction Tech Sales Intelligence",
    vertical: "construction",
    description: "Pre-configured for construction technology companies. Includes project bid tracking, permit data, and subcontractor network mapping.",
    agents: [],
    connectorRequirements: [],
  },
};

export function getPackage(vertical: AgentPackageVertical): AgentPackage {
  return AGENT_PACKAGES[vertical];
}

export function listPackages(): AgentPackage[] {
  return Object.values(AGENT_PACKAGES);
}
