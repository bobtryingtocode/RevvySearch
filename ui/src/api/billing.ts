import { api } from "./client";

export interface SubscriptionInfo {
  plan: string;
  status: string;
  agentRunLimit: number;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface OAuthProvider {
  id: string;
  name: string;
  connected: boolean;
  expiresAt: string | null;
  configured: boolean;
}

export const billingApi = {
  getSubscription: () => api.get<SubscriptionInfo>("/billing/subscription"),
  createCheckout: (plan: string) =>
    api.post<{ url: string }>("/billing/create-checkout", { plan }),
  createPortal: () => api.post<{ url: string }>("/billing/create-portal", {}),
};

export const oauthApi = {
  getProviders: () => api.get<OAuthProvider[]>("/oauth/providers"),
  disconnect: (provider: string) => api.delete(`/oauth/disconnect/${provider}`),
  saveApiKey: (provider: string, apiKey: string) =>
    api.post(`/oauth/api-key/${provider}`, { apiKey }),
};

export const adminApi = {
  getSystemHealth: () => api.get<Record<string, unknown>>("/admin/system-health"),
  getUsers: () => api.get<Array<Record<string, unknown>>>("/admin/users"),
};

export const territoryApi = {
  list: (companyId: string) =>
    api.get<Array<Record<string, unknown>>>(`/companies/${companyId}/sales/territories`),
  create: (companyId: string, data: Record<string, unknown>) =>
    api.post(`/companies/${companyId}/sales/territories`, data),
  update: (companyId: string, id: string, data: Record<string, unknown>) =>
    api.put(`/companies/${companyId}/sales/territories/${id}`, data),
  delete: (companyId: string, id: string) =>
    api.delete(`/companies/${companyId}/sales/territories/${id}`),
};
