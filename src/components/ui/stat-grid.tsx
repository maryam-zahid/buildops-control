import DashboardStatCard from "@/components/dashboards/dashboard-stat-card";

import type { DashboardStatistic } from "@/types/dashboard.types";

/* Row of statistic cards (same grid as the user management page). */

export default function StatGrid({
  statistics,
  label,
}: {
  statistics: DashboardStatistic[];
  label: string;
}) {
  return (
    <section
      aria-label={label}
      className="grid grid-cols-1 gap-4 tablet:grid-cols-2 tablet:gap-5 desktop:grid-cols-4 desktop:gap-6"
    >
      {statistics.map((statistic) => (
        <DashboardStatCard key={statistic.label} {...statistic} />
      ))}
    </section>
  );
}
