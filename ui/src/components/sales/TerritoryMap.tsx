import type { SalesAccount } from "@paperclipai/shared";
import { Building2 } from "lucide-react";

function healthColor(score: number | null): string {
  if (score == null) return "bg-gray-200 dark:bg-gray-700";
  if (score >= 70) return "bg-green-200 dark:bg-green-900";
  if (score >= 40) return "bg-amber-200 dark:bg-amber-900";
  return "bg-red-200 dark:bg-red-900";
}

function healthBorder(score: number | null): string {
  if (score == null) return "border-gray-300 dark:border-gray-600";
  if (score >= 70) return "border-green-400 dark:border-green-700";
  if (score >= 40) return "border-amber-400 dark:border-amber-700";
  return "border-red-400 dark:border-red-700";
}

interface TerritoryMapProps {
  accounts: SalesAccount[];
  onSelect?: (account: SalesAccount) => void;
}

export function TerritoryMap({ accounts, onSelect }: TerritoryMapProps) {
  if (accounts.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        <Building2 className="h-8 w-8 mx-auto mb-2 opacity-30" />
        <p>No accounts in territory</p>
      </div>
    );
  }

  // Group by territory
  const territories = new Map<string, SalesAccount[]>();
  for (const account of accounts) {
    const key = account.territory ?? "Unassigned";
    if (!territories.has(key)) territories.set(key, []);
    territories.get(key)!.push(account);
  }

  return (
    <div className="space-y-4">
      {Array.from(territories.entries()).map(([territory, accts]) => (
        <div key={territory}>
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
            {territory} ({accts.length})
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
            {accts.map((account) => (
              <div
                key={account.id}
                className={`rounded-lg border ${healthBorder(account.healthScore)} ${healthColor(account.healthScore)} p-3 transition-all ${onSelect ? "hover:scale-[1.02] cursor-pointer" : ""}`}
                onClick={() => onSelect?.(account)}
                title={`Health: ${account.healthScore ?? "N/A"}`}
              >
                <p className="text-xs font-medium truncate">{account.name}</p>
                <div className="flex items-center justify-between mt-1.5">
                  {account.industry && (
                    <span className="text-[10px] text-muted-foreground truncate">
                      {account.industry}
                    </span>
                  )}
                  {account.healthScore != null && (
                    <span className="text-[10px] font-semibold tabular-nums ml-auto">
                      {account.healthScore}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
