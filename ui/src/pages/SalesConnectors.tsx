import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCompany } from "../context/CompanyContext";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { queryKeys } from "../lib/queryKeys";
import { mcpConnectorsApi } from "../api/sales";
import { PageSkeleton } from "../components/PageSkeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plug, CheckCircle2, XCircle, AlertCircle, RefreshCw } from "lucide-react";
import type { McpConnector } from "@paperclipai/shared";

const statusIcons: Record<string, typeof CheckCircle2> = {
  active: CheckCircle2,
  inactive: AlertCircle,
  error: XCircle,
};

const statusColors: Record<string, string> = {
  active: "text-green-500",
  inactive: "text-muted-foreground",
  error: "text-red-500",
};

const categoryLabels: Record<string, string> = {
  crm: "CRM",
  enrichment: "Enrichment",
  communication: "Communication",
  signals: "Signals",
  financial: "Financial",
  workflow: "Workflow",
};

export function SalesConnectors() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const queryClient = useQueryClient();

  useEffect(() => {
    setBreadcrumbs([
      { label: "Sales Intelligence", href: "/sales" },
      { label: "Connectors" },
    ]);
  }, [setBreadcrumbs]);

  const { data: connectors, isLoading } = useQuery({
    queryKey: queryKeys.sales.connectors(selectedCompanyId!),
    queryFn: () => mcpConnectorsApi.list(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });

  const healthCheckMutation = useMutation({
    mutationFn: ({ connectorId }: { connectorId: string }) =>
      mcpConnectorsApi.healthCheck(selectedCompanyId!, connectorId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sales.connectors(selectedCompanyId!) });
    },
  });

  if (!selectedCompanyId) return null;
  if (isLoading) return <PageSkeleton />;

  // Group by category
  const byCategory = new Map<string, McpConnector[]>();
  for (const c of connectors ?? []) {
    if (!byCategory.has(c.category)) byCategory.set(c.category, []);
    byCategory.get(c.category)!.push(c);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">MCP Connectors</h1>
        <Button variant="outline" size="sm">
          <Plug className="h-4 w-4 mr-1.5" />
          Add Connector
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Manage connections to your CRM, enrichment providers, and communication tools via the Model Context Protocol.
      </p>

      {(connectors ?? []).length === 0 ? (
        <div className="text-center py-12 text-muted-foreground border border-dashed border-border rounded-lg">
          <Plug className="h-8 w-8 mx-auto mb-2 opacity-30" />
          <p>No connectors configured</p>
          <p className="text-xs mt-1">Add an MCP connector to get started</p>
        </div>
      ) : (
        Array.from(byCategory.entries()).map(([category, categoryConnectors]) => (
          <div key={category}>
            <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
              {categoryLabels[category] ?? category}
            </h3>
            <div className="space-y-2">
              {categoryConnectors.map((connector) => {
                const StatusIcon = statusIcons[connector.status] ?? AlertCircle;
                return (
                  <div key={connector.id} className="rounded-lg border border-border bg-card p-4 flex items-center gap-4">
                    <StatusIcon className={`h-5 w-5 shrink-0 ${statusColors[connector.status] ?? ""}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{connector.name}</span>
                        <Badge variant="secondary" className="text-[10px]">{connector.serverType}</Badge>
                        <Badge variant="outline" className="text-[10px]">{connector.transport}</Badge>
                      </div>
                      {connector.healthStatus && (
                        <p className="text-xs text-muted-foreground mt-1 truncate">
                          {connector.healthStatus}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => healthCheckMutation.mutate({ connectorId: connector.id })}
                      disabled={healthCheckMutation.isPending}
                    >
                      <RefreshCw className={`h-4 w-4 ${healthCheckMutation.isPending ? "animate-spin" : ""}`} />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
