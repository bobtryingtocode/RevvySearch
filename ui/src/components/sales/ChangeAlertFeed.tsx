import type { SalesChangeEvent } from "@paperclipai/shared";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Bell, TrendingUp, Users, DollarSign, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const severityColors: Record<string, string> = {
  low: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  medium: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
  high: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
  critical: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
};

const eventTypeIcons: Record<string, LucideIcon> = {
  leadership_change: Users,
  funding_round: DollarSign,
  acquisition: TrendingUp,
  tech_stack_change: Zap,
  earnings_surprise: TrendingUp,
  default: Bell,
};

interface ChangeAlertFeedProps {
  events: SalesChangeEvent[];
  onAcknowledge?: (eventId: string) => void;
}

export function ChangeAlertFeed({ events, onAcknowledge }: ChangeAlertFeedProps) {
  if (events.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        <Bell className="h-8 w-8 mx-auto mb-2 opacity-30" />
        <p>No change events detected</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {events.map((event) => {
        const Icon = eventTypeIcons[event.eventType] ?? eventTypeIcons.default;
        return (
          <div
            key={event.id}
            className="rounded-lg border border-border bg-card p-3 flex items-start gap-3"
          >
            <div className={`rounded-full p-1.5 shrink-0 ${event.severity === "critical" ? "bg-red-100 dark:bg-red-900" : "bg-muted"}`}>
              <Icon className={`h-3.5 w-3.5 ${event.severity === "critical" ? "text-red-600 dark:text-red-400" : "text-muted-foreground"}`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium truncate">{event.title}</p>
                <Badge className={`text-[10px] shrink-0 ${severityColors[event.severity] ?? severityColors.medium}`}>
                  {event.severity}
                </Badge>
              </div>
              {event.summary && (
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{event.summary}</p>
              )}
              {event.recommendedAction && (
                <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                  {event.recommendedAction}
                </p>
              )}
            </div>
            {onAcknowledge && event.acknowledged === "no" && (
              <button
                onClick={() => onAcknowledge(event.id)}
                className="text-xs text-muted-foreground hover:text-foreground shrink-0"
              >
                Dismiss
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
