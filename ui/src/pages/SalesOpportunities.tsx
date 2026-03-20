import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCompany } from "../context/CompanyContext";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { queryKeys } from "../lib/queryKeys";
import { salesOpportunitiesApi } from "../api/sales";
import { OpportunityKanban } from "../components/sales/OpportunityKanban";
import { PageSkeleton } from "../components/PageSkeleton";
import { TrendingUp, DollarSign, Target } from "lucide-react";
import { SalesMetricCard } from "../components/sales/SalesMetricCard";

function formatCurrency(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function SalesOpportunities() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();

  useEffect(() => {
    setBreadcrumbs([
      { label: "Sales Intelligence", href: "/sales" },
      { label: "Pipeline" },
    ]);
  }, [setBreadcrumbs]);

  const { data: opportunities, isLoading } = useQuery({
    queryKey: queryKeys.sales.opportunities(selectedCompanyId!),
    queryFn: () => salesOpportunitiesApi.list(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const { data: pipelineData } = useQuery({
    queryKey: queryKeys.sales.pipeline(selectedCompanyId!),
    queryFn: () => salesOpportunitiesApi.pipeline(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  if (!selectedCompanyId) return null;
  if (isLoading) return <PageSkeleton />;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Pipeline</h1>

      {/* Pipeline summary */}
      <div className="grid grid-cols-3 gap-3">
        <SalesMetricCard
          icon={TrendingUp}
          value={pipelineData?.summary.dealCount ?? 0}
          label="Active Deals"
        />
        <SalesMetricCard
          icon={DollarSign}
          value={formatCurrency(pipelineData?.summary.totalValueCents ?? 0)}
          label="Total Value"
        />
        <SalesMetricCard
          icon={Target}
          value={`${pipelineData?.summary.avgProbability ?? 0}%`}
          label="Avg Probability"
        />
      </div>

      {/* Kanban board */}
      <div className="rounded-lg border border-border bg-card p-4">
        <OpportunityKanban opportunities={opportunities ?? []} />
      </div>
    </div>
  );
}
