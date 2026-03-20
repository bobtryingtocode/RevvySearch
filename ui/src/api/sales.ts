import type {
  SalesAccount,
  SalesProspect,
  SalesOpportunity,
  SalesDashboardSummary,
  McpConnector,
  SalesAgentRun,
  SalesAgentType,
} from "@paperclipai/shared";
import { api } from "./client";

export const salesAccountsApi = {
  list: (companyId: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return api.get<SalesAccount[]>(`/companies/${companyId}/sales/accounts${qs}`);
  },
  get: (companyId: string, accountId: string) =>
    api.get<SalesAccount>(`/companies/${companyId}/sales/accounts/${accountId}`),
  create: (companyId: string, data: Partial<SalesAccount>) =>
    api.post<SalesAccount>(`/companies/${companyId}/sales/accounts`, data),
  update: (companyId: string, accountId: string, data: Partial<SalesAccount>) =>
    api.patch<SalesAccount>(`/companies/${companyId}/sales/accounts/${accountId}`, data),
  delete: (companyId: string, accountId: string) =>
    api.delete(`/companies/${companyId}/sales/accounts/${accountId}`),
  territories: (companyId: string) =>
    api.get<Array<{ territory: string; count: number }>>(`/companies/${companyId}/sales/territories`),
};

export const salesProspectsApi = {
  list: (companyId: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return api.get<SalesProspect[]>(`/companies/${companyId}/sales/prospects${qs}`);
  },
  get: (companyId: string, prospectId: string) =>
    api.get<SalesProspect>(`/companies/${companyId}/sales/prospects/${prospectId}`),
  create: (companyId: string, data: Partial<SalesProspect>) =>
    api.post<SalesProspect>(`/companies/${companyId}/sales/prospects`, data),
  update: (companyId: string, prospectId: string, data: Partial<SalesProspect>) =>
    api.patch<SalesProspect>(`/companies/${companyId}/sales/prospects/${prospectId}`, data),
};

export const salesOpportunitiesApi = {
  list: (companyId: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return api.get<SalesOpportunity[]>(`/companies/${companyId}/sales/opportunities${qs}`);
  },
  get: (companyId: string, opportunityId: string) =>
    api.get<SalesOpportunity>(`/companies/${companyId}/sales/opportunities/${opportunityId}`),
  create: (companyId: string, data: Partial<SalesOpportunity>) =>
    api.post<SalesOpportunity>(`/companies/${companyId}/sales/opportunities`, data),
  update: (companyId: string, opportunityId: string, data: Partial<SalesOpportunity>) =>
    api.patch<SalesOpportunity>(`/companies/${companyId}/sales/opportunities/${opportunityId}`, data),
  pipeline: (companyId: string) =>
    api.get<{ stages: Array<{ stage: string; count: number; totalValueCents: number; avgProbability: number }>; summary: { dealCount: number; totalValueCents: number; avgProbability: number } }>(`/companies/${companyId}/sales/pipeline`),
};

export const salesDashboardApi = {
  summary: (companyId: string) =>
    api.get<SalesDashboardSummary>(`/companies/${companyId}/sales/dashboard`),
};

export const mcpConnectorsApi = {
  list: (companyId: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return api.get<McpConnector[]>(`/companies/${companyId}/mcp/connectors${qs}`);
  },
  get: (companyId: string, connectorId: string) =>
    api.get<McpConnector>(`/companies/${companyId}/mcp/connectors/${connectorId}`),
  create: (companyId: string, data: Partial<McpConnector>) =>
    api.post<McpConnector>(`/companies/${companyId}/mcp/connectors`, data),
  update: (companyId: string, connectorId: string, data: Partial<McpConnector>) =>
    api.patch<McpConnector>(`/companies/${companyId}/mcp/connectors/${connectorId}`, data),
  delete: (companyId: string, connectorId: string) =>
    api.delete(`/companies/${companyId}/mcp/connectors/${connectorId}`),
  healthCheck: (companyId: string, connectorId: string) =>
    api.post<{ healthy: boolean; toolCount: number; latencyMs: number; error?: string }>(
      `/companies/${companyId}/mcp/connectors/${connectorId}/health-check`, {}),
  specs: () => api.get<Record<string, unknown>>("/mcp/specs"),
  specsByCategory: () => api.get<Record<string, unknown[]>>("/mcp/specs/by-category"),
};

export const salesAgentsApi = {
  definitions: () => api.get<Record<string, unknown>>("/sales/agent-definitions"),
  run: (companyId: string, data: { agentType: SalesAgentType; params?: Record<string, unknown> }) =>
    api.post<SalesAgentRun>(`/companies/${companyId}/sales/agents/run`, data),
  chain: (companyId: string, data: { chain: SalesAgentType[]; params?: Record<string, unknown> }) =>
    api.post<SalesAgentRun[]>(`/companies/${companyId}/sales/agents/chain`, data),
  query: (companyId: string, data: { query: string; agentType?: SalesAgentType }) =>
    api.post<SalesAgentRun>(`/companies/${companyId}/sales/agents/query`, data),
  sweep: (companyId: string) =>
    api.post<SalesAgentRun[]>(`/companies/${companyId}/sales/agents/sweep`, {}),
};
