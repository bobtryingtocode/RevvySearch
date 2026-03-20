import type { SalesProspect } from "@paperclipai/shared";
import { Badge } from "@/components/ui/badge";
import { User, Mail, Building2, Star } from "lucide-react";

const statusVariants: Record<string, string> = {
  new: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  qualified: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  contacted: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  converted: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  disqualified: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
};

interface ProspectCardProps {
  prospect: SalesProspect;
  onClick?: () => void;
}

export function ProspectCard({ prospect, onClick }: ProspectCardProps) {
  const fullName = [prospect.firstName, prospect.lastName].filter(Boolean).join(" ") || "Unknown";
  const score = prospect.qualificationScore ?? 0;

  return (
    <div
      className={`rounded-lg border border-border bg-card p-4 transition-colors ${onClick ? "hover:bg-accent/50 cursor-pointer" : ""}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground shrink-0" />
            <p className="font-medium text-sm truncate">{fullName}</p>
          </div>

          {prospect.title && (
            <p className="text-xs text-muted-foreground mt-1 truncate">{prospect.title}</p>
          )}

          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-xs text-muted-foreground">
            {prospect.email && (
              <span className="flex items-center gap-1">
                <Mail className="h-3 w-3" />
                {prospect.email}
              </span>
            )}
            {prospect.department && (
              <span className="flex items-center gap-1">
                <Building2 className="h-3 w-3" />
                {prospect.department}
              </span>
            )}
          </div>

          {prospect.qualificationReason && (
            <p className="text-xs text-muted-foreground/70 mt-2 line-clamp-2">
              {prospect.qualificationReason}
            </p>
          )}
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="flex items-center gap-1">
            <Star className={`h-3.5 w-3.5 ${score >= 70 ? "text-green-500" : score >= 40 ? "text-amber-500" : "text-red-500"}`} />
            <span className="text-sm font-semibold tabular-nums">{score}</span>
          </div>
          <Badge className={`text-[10px] ${statusVariants[prospect.status] ?? statusVariants.new}`}>
            {prospect.status}
          </Badge>
        </div>
      </div>
    </div>
  );
}
