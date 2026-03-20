import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCompany } from "../context/CompanyContext";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { queryKeys } from "../lib/queryKeys";
import { salesDashboardApi, salesAccountsApi, salesProspectsApi, salesOpportunitiesApi } from "../api/sales";
import { SalesMetricCard } from "../components/sales/SalesMetricCard";
import { ProspectCard } from "../components/sales/ProspectCard";
import { TerritoryMap } from "../components/sales/TerritoryMap";
import { OpportunityKanban } from "../components/sales/OpportunityKanban";
import { PageSkeleton } from "../components/PageSkeleton";
import {
  Building2,
  Users,
  TrendingUp,
  DollarSign,
  Target,
  AlertTriangle,
  Bot,
  BarChart3,
} from "lucide-react";

function formatCurrency(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function SalesDashboard() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();

  useEffect(() => {
    setBreadcrumbs([{ label: "Sales Intelligence" }]);
  }, [setBreadcrumbs]);

  const { data: summary, isLoading } = useQuery({
    queryKey: queryKeys.sales.dashboard(selectedCompanyId!),
    queryFn: () => salesDashboardApi.summary(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const { data: accounts } = useQuery({
    queryKey: queryKeys.sales.accounts(selectedCompanyId!),
    queryFn: () => salesAccountsApi.list(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const { data: prospects } = useQuery({
    queryKey: queryKeys.sales.prospects(selectedCompanyId!),
    queryFn: () => salesProspectsApi.list(selectedCompanyId!, { limit: "10" }),
    enabled: !!selectedCompanyId,
  });

  const { data: opportunities } = useQuery({
    queryKey: queryKeys.sales.opportunities(selectedCompanyId!),
    queryFn: () => salesOpportunitiesApi.list(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  if (!selectedCompanyId) return null;
  if (isLoading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Sales Intelligence</h1>
        <p className="text-sm text-muted-foreground mt-1">
          AI-powered sales insights across your territory
        </p>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <SalesMetricCard
          icon={Building2}
          value={summary?.accounts.total ?? 0}
          label="Accounts"
          variant={summary?.accounts.atRisk ? "warning" : "default"}
        />
        <SalesMetricCard
          icon={Users}
          value={summary?.prospects.total ?? 0}
          label="Prospects"
        />
        <SalesMetricCard
          icon={Target}
          value={summary?.prospects.qualified ?? 0}
          label="Qualified"
          variant="success"
        />
        <SalesMetricCard
          icon={TrendingUp}
          value={summary?.pipeline.dealCount ?? 0}
          label="Active Deals"
        />
        <SalesMetricCard
          icon={DollarSign}
          value={formatCurrency(summary?.pipeline.totalValueCents ?? 0)}
          label="Pipeline Value"
        />
        <SalesMetricCard
          icon={AlertTriangle}
          value={summary?.changeEvents.unacknowledgedCount ?? 0}
          label="Alerts"
          variant={summary?.changeEvents.criticalCount ? "danger" : "default"}
        />
      </div>

      {/* Agent activity bar */}
      <div className="flex items-center gap-4 rounded-lg border border-border bg-card px-4 py-3 text-sm">
        <Bot className="h-4 w-4 text-muted-foreground" />
        <span className="text-muted-foreground">Agent activity:</span>
        <span className="font-medium">{summary?.agentActivity.runsToday ?? 0} runs today</span>
        <span className="text-muted-foreground">|</span>
        <span className="font-medium">{summary?.agentActivity.runsThisWeek ?? 0} this week</span>
        {(summary?.agentActivity.avgDurationMs ?? 0) > 0 && (
          <>
            <span className="text-muted-foreground">|</span>
            <span className="font-medium">
              {Math.round((summary?.agentActivity.avgDurationMs ?? 0) / 1000)}s avg
            </span>
          </>
        )}
      </div>

      {/* Territory Map */}
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <BarChart3 className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">Territory Overview</h3>
        </div>
        <TerritoryMap accounts={accounts ?? []} />
      </div>

      {/* Two-column layout: Prospects + Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent Prospects */}
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <Users className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">Recent Prospects</h3>
          </div>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {(prospects ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                No prospects yet. Run the Prospect Agent to discover leads.
              </p>
            ) : (
              (prospects ?? []).map((p) => <ProspectCard key={p.id} prospect={p} />)
            )}
          </div>
        </div>

        {/* Whitespace summary */}
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <DollarSign className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">Whitespace Revenue Potential</h3>
          </div>
          <div className="text-center py-8">
            <p className="text-3xl font-semibold tabular-nums">
              {formatCurrency(summary?.whitespace.totalRevenuePotentialCents ?? 0)}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              across {summary?.whitespace.accountsAnalyzed ?? 0} analyzed accounts
            </p>
          </div>
        </div>
      </div>

      {/* Pipeline Kanban */}
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">Pipeline</h3>
        </div>
        <OpportunityKanban opportunities={opportunities ?? []} />
      </div>
    </div>
  );
}
