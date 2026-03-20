// ─── Sales Account ───────────────────────────────────────────────────────────

export interface SalesAccount {
  id: string;
  companyId: string;
  externalId: string | null;
  name: string;
  domain: string | null;
  industry: string | null;
  employeeCount: number | null;
  annualRevenueCents: number | null;
  healthScore: number | null;
  territory: string | null;
  ownerAgentId: string | null;
  installedProducts: string[];
  crmSource: string | null;
  lastSyncedAt: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Sales Prospect ──────────────────────────────────────────────────────────

export type ProspectStatus = "new" | "qualified" | "contacted" | "converted" | "disqualified";
export type ProspectSource = "enrichment" | "intent_signal" | "manual" | "referral" | "crm_sync";

export interface SalesProspect {
  id: string;
  companyId: string;
  accountId: string | null;
  externalId: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  title: string | null;
  department: string | null;
  qualificationScore: number | null;
  qualificationReason: string | null;
  status: ProspectStatus;
  source: string | null;
  enrichmentData: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Sales Opportunity ───────────────────────────────────────────────────────

export type OpportunityStage =
  | "discovery"
  | "qualification"
  | "proposal"
  | "negotiation"
  | "closed_won"
  | "closed_lost";

export interface SalesOpportunity {
  id: string;
  companyId: string;
  accountId: string | null;
  name: string;
  stage: OpportunityStage;
  valueCents: number | null;
  probability: number | null;
  expectedCloseDate: string | null;
  riskFlags: string[];
  nextBestAction: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Whitespace Analysis ─────────────────────────────────────────────────────

export interface SalesWhitespaceAnalysis {
  id: string;
  companyId: string;
  accountId: string;
  installedProducts: string[];
  availableProducts: string[];
  gapProducts: string[];
  revenuePotentialCents: number | null;
  analysis: string | null;
  recommendations: string[];
  metadata: Record<string, unknown> | null;
  analyzedAt: string;
  createdAt: string;
}

// ─── Change Events ───────────────────────────────────────────────────────────

export type ChangeEventType =
  | "leadership_change"
  | "funding_round"
  | "acquisition"
  | "earnings_surprise"
  | "tech_stack_change"
  | "expansion"
  | "layoffs"
  | "new_product"
  | "partnership"
  | "regulatory";

export type ChangeEventSeverity = "low" | "medium" | "high" | "critical";

export interface SalesChangeEvent {
  id: string;
  companyId: string;
  accountId: string | null;
  eventType: ChangeEventType;
  severity: ChangeEventSeverity;
  title: string;
  summary: string | null;
  sourceUrl: string | null;
  recommendedAction: string | null;
  acknowledged: string;
  metadata: Record<string, unknown> | null;
  detectedAt: string;
  createdAt: string;
}

// ─── Sales Agent Run ─────────────────────────────────────────────────────────

export type SalesAgentType = "prospect" | "whitespace" | "outreach" | "change" | "pipeline";
export type SalesAgentRunStatus = "running" | "completed" | "failed" | "cancelled";
export type SalesAgentTrigger = "scheduled" | "on_demand" | "chain" | "event";

export interface SalesAgentRun {
  id: string;
  companyId: string;
  agentId: string | null;
  agentType: SalesAgentType;
  status: SalesAgentRunStatus;
  triggerType: SalesAgentTrigger;
  input: Record<string, unknown> | null;
  output: Record<string, unknown> | null;
  toolCalls: Array<Record<string, unknown>>;
  tokensUsed: number | null;
  durationMs: number | null;
  errorMessage: string | null;
  metadata: Record<string, unknown> | null;
  startedAt: string;
  completedAt: string | null;
  createdAt: string;
}

// ─── MCP Connector ───────────────────────────────────────────────────────────

export type McpConnectorCategory = "crm" | "enrichment" | "communication" | "signals" | "financial" | "workflow";
export type McpConnectorTransport = "stdio" | "sse" | "streamable-http";
export type McpConnectorStatus = "active" | "inactive" | "error";

export interface McpConnector {
  id: string;
  companyId: string;
  name: string;
  category: McpConnectorCategory;
  serverType: string;
  transport: McpConnectorTransport;
  connectionConfig: Record<string, unknown>;
  status: McpConnectorStatus;
  lastHealthCheckAt: string | null;
  healthStatus: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Sales Dashboard ─────────────────────────────────────────────────────────

export interface SalesDashboardSummary {
  companyId: string;
  accounts: {
    total: number;
    healthy: number;
    atRisk: number;
    newThisMonth: number;
  };
  prospects: {
    total: number;
    qualified: number;
    contacted: number;
    newThisWeek: number;
  };
  pipeline: {
    totalValueCents: number;
    dealCount: number;
    avgProbability: number;
    stageBreakdown: Record<string, number>;
  };
  whitespace: {
    totalRevenuePotentialCents: number;
    accountsAnalyzed: number;
    topGapProducts: string[];
  };
  changeEvents: {
    unacknowledgedCount: number;
    criticalCount: number;
    recentEvents: SalesChangeEvent[];
  };
  agentActivity: {
    runsToday: number;
    runsThisWeek: number;
    avgDurationMs: number;
  };
}

// ─── Agent Package ───────────────────────────────────────────────────────────

export type AgentPackageVertical = "insurance" | "manufacturing" | "construction" | "saas";

export interface SalesAgentSpec {
  type: SalesAgentType;
  name: string;
  description: string;
  requiredConnectors: McpConnectorCategory[];
  promptTemplate: string;
  outputSchema?: Record<string, unknown>;
}

export interface AgentPackage {
  id: string;
  name: string;
  vertical: AgentPackageVertical;
  description: string;
  agents: SalesAgentSpec[];
  connectorRequirements: Array<{
    category: McpConnectorCategory;
    serverTypes: string[];
    required: boolean;
  }>;
  productCatalog?: string[];
  dashboardViews?: string[];
}
