import Card from "@/components/ui/card";

import type {
  DashboardStatistic,
} from "@/types/dashboard.types";

const toneClasses = {
  default: "text-foreground",
  success: "text-success",
  danger: "text-danger",
  warning: "text-warning",
};

export default function DashboardStatCard({
  label,
  value,
  description,
  tone = "default",
}: DashboardStatistic) {
  return (
    <Card className="space-y-3">
      <p className="app-description">
        {label}
      </p>

      <p
        className={`
          text-3xl font-bold tabular-nums
          wide:text-4xl
          ${toneClasses[tone]}
        `}
      >
        {value}
      </p>

      <p className="text-xs text-muted">
        {description}
      </p>
    </Card>
  );
}