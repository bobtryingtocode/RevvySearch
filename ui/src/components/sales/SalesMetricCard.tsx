import type { LucideIcon } from "lucide-react";

interface SalesMetricCardProps {
  icon: LucideIcon;
  value: string | number;
  label: string;
  trend?: { value: number; label: string };
  variant?: "default" | "success" | "warning" | "danger";
}

const variantColors = {
  default: "text-muted-foreground/50",
  success: "text-green-500",
  warning: "text-amber-500",
  danger: "text-red-500",
};

export function SalesMetricCard({ icon: Icon, value, label, trend, variant = "default" }: SalesMetricCardProps) {
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-4 sm:px-5 sm:py-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums">
            {value}
          </p>
          <p className="text-xs sm:text-sm font-medium text-muted-foreground mt-1">
            {label}
          </p>
          {trend && (
            <p className={`text-xs mt-1.5 ${trend.value >= 0 ? "text-green-500" : "text-red-500"}`}>
              {trend.value >= 0 ? "+" : ""}{trend.value}% {trend.label}
            </p>
          )}
        </div>
        <Icon className={`h-5 w-5 shrink-0 mt-1 ${variantColors[variant]}`} />
      </div>
    </div>
  );
}
