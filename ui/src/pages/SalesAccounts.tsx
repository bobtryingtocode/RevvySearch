import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@/lib/router";
import { useCompany } from "../context/CompanyContext";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { queryKeys } from "../lib/queryKeys";
import { salesAccountsApi } from "../api/sales";
import { PageSkeleton } from "../components/PageSkeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Building2, Search, ExternalLink } from "lucide-react";
import type { SalesAccount } from "@paperclipai/shared";

function healthBadge(score: number | null) {
  if (score == null) return <Badge variant="secondary">N/A</Badge>;
  if (score >= 70) return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">{score}</Badge>;
  if (score >= 40) return <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200">{score}</Badge>;
  return <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">{score}</Badge>;
}

export function SalesAccounts() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const [search, setSearch] = useState("");

  useEffect(() => {
    setBreadcrumbs([
      { label: "Sales Intelligence", href: "/sales" },
      { label: "Accounts" },
    ]);
  }, [setBreadcrumbs]);

  const { data: accounts, isLoading } = useQuery({
    queryKey: queryKeys.sales.accounts(selectedCompanyId!, search),
    queryFn: () => salesAccountsApi.list(selectedCompanyId!, search ? { search } : undefined),
    enabled: !!selectedCompanyId,
  });

  if (!selectedCompanyId) return null;
  if (isLoading) return <PageSkeleton />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Accounts</h1>
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search accounts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th className="text-left px-4 py-2 font-medium text-muted-foreground">Account</th>
              <th className="text-left px-4 py-2 font-medium text-muted-foreground">Industry</th>
              <th className="text-left px-4 py-2 font-medium text-muted-foreground">Territory</th>
              <th className="text-center px-4 py-2 font-medium text-muted-foreground">Health</th>
              <th className="text-right px-4 py-2 font-medium text-muted-foreground">Employees</th>
              <th className="text-left px-4 py-2 font-medium text-muted-foreground">Products</th>
            </tr>
          </thead>
          <tbody>
            {(accounts ?? []).length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-8 text-muted-foreground">
                  <Building2 className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p>No accounts yet</p>
                </td>
              </tr>
            ) : (
              (accounts ?? []).map((account: SalesAccount) => (
                <tr key={account.id} className="border-b border-border last:border-0 hover:bg-accent/30">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{account.name}</span>
                      {account.domain && (
                        <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                          <ExternalLink className="h-3 w-3" />
                          {account.domain}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{account.industry ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{account.territory ?? "—"}</td>
                  <td className="px-4 py-3 text-center">{healthBadge(account.healthScore)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                    {account.employeeCount?.toLocaleString() ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 flex-wrap">
                      {(account.installedProducts ?? []).slice(0, 3).map((p) => (
                        <Badge key={p} variant="secondary" className="text-[10px]">{p}</Badge>
                      ))}
                      {(account.installedProducts?.length ?? 0) > 3 && (
                        <Badge variant="secondary" className="text-[10px]">
                          +{(account.installedProducts?.length ?? 0) - 3}
                        </Badge>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
