import type { ReactNode } from "react";

import PageHeader from "@/components/layout/page-header";
import StatGrid from "@/components/ui/stat-grid";

import DashboardWelcome from "./dashboard-welcome";
import DashboardAccount from "./dashboard-account";
import DashboardFeatureCard from "./dashboard-feature-card";

import type {
  DashboardUser,
  DashboardFeature,
  DashboardStatistic,
} from "@/types/dashboard.types";

type RoleWorkspaceProps = {
  user: DashboardUser;
  title: string;
  description: string;
  welcomeDescription: string;
  features: readonly DashboardFeature[];
  statistics?: DashboardStatistic[];
  children?: ReactNode;
};

export default function RoleWorkspace({
  user,
  title,
  description,
  welcomeDescription,
  features,
  statistics,
  children,
}: RoleWorkspaceProps) {
  const hasAvailable = features.some((feature) => feature.href);

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title={title}
        description={description}
      />

      <DashboardWelcome
        user={user}
        description={welcomeDescription}
      />

      {statistics && statistics.length > 0 && (
        <StatGrid
          label="Workspace overview"
          statistics={statistics}
        />
      )}

      {children}

      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="app-section-title">
            Your Workspace
          </h2>

          <p className="app-description">
            {hasAvailable
              ? "Available features open directly. Planned features become available as their modules are implemented."
              : "These operational features will become available as their modules are implemented."}
          </p>
        </div>

        <div className="app-grid">
          {features.map((feature) => (
            <DashboardFeatureCard
              key={feature.title}
              title={feature.title}
              description={feature.description}
              href={feature.href}
              actionLabel={feature.actionLabel}
            />
          ))}
        </div>
      </section>

      <DashboardAccount user={user} />
    </div>
  );
}