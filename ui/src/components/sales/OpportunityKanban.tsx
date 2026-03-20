import type { SalesOpportunity } from "@paperclipai/shared";
import { Badge } from "@/components/ui/badge";

const STAGES = [
  { key: "discovery", label: "Discovery", color: "bg-blue-500" },
  { key: "qualification", label: "Qualification", color: "bg-indigo-500" },
  { key: "proposal", label: "Proposal", color: "bg-purple-500" },
  { key: "negotiation", label: "Negotiation", color: "bg-amber-500" },
  { key: "closed_won", label: "Won", color: "bg-green-500" },
  { key: "closed_lost", label: "Lost", color: "bg-red-500" },
] as const;

function formatCurrency(cents: number | null): string {
  if (cents == null) return "$0";
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

interface OpportunityKanbanProps {
  opportunities: SalesOpportunity[];
  onSelect?: (opportunity: SalesOpportunity) => void;
}

export function OpportunityKanban({ opportunities, onSelect }: OpportunityKanbanProps) {
  const byStage = new Map<string, SalesOpportunity[]>();
  for (const stage of STAGES) {
    byStage.set(stage.key, []);
  }
  for (const opp of opportunities) {
    const list = byStage.get(opp.stage);
    if (list) list.push(opp);
    else byStage.set(opp.stage, [opp]);
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {STAGES.map((stage) => {
        const stageOpps = byStage.get(stage.key) ?? [];
        const totalValue = stageOpps.reduce((sum, o) => sum + (o.valueCents ?? 0), 0);

        return (
          <div key={stage.key} className="flex-shrink-0 w-64">
            <div className="flex items-center gap-2 mb-2 px-1">
              <div className={`w-2 h-2 rounded-full ${stage.color}`} />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {stage.label}
              </span>
              <Badge variant="secondary" className="text-[10px] ml-auto">
                {stageOpps.length}
              </Badge>
            </div>
            <div className="text-[10px] text-muted-foreground/60 px-1 mb-2">
              {formatCurrency(totalValue)}
            </div>
            <div className="space-y-2">
              {stageOpps.map((opp) => (
                <div
                  key={opp.id}
                  className={`rounded-lg border border-border bg-card p-3 ${onSelect ? "hover:bg-accent/50 cursor-pointer" : ""}`}
                  onClick={() => onSelect?.(opp)}
                >
                  <p className="text-sm font-medium truncate">{opp.name}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs font-semibold tabular-nums">
                      {formatCurrency(opp.valueCents)}
                    </span>
                    {opp.probability != null && (
                      <span className={`text-xs tabular-nums ${opp.probability >= 70 ? "text-green-500" : opp.probability >= 40 ? "text-amber-500" : "text-red-500"}`}>
                        {opp.probability}%
                      </span>
                    )}
                  </div>
                  {opp.riskFlags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {opp.riskFlags.slice(0, 2).map((flag) => (
                        <Badge key={flag} variant="destructive" className="text-[10px]">
                          {flag}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {opp.nextBestAction && (
                    <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-2 line-clamp-1">
                      {opp.nextBestAction}
                    </p>
                  )}
                </div>
              ))}
              {stageOpps.length === 0 && (
                <div className="text-xs text-muted-foreground/40 text-center py-4 border border-dashed border-border rounded-lg">
                  No deals
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
