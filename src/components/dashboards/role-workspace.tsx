import PageHeader from "@/components/layout/page-header";

import DashboardWelcome from "./dashboard-welcome";
import DashboardAccount from "./dashboard-account";
import DashboardFeatureCard from "./dashboard-feature-card";

import type {
  DashboardUser,
  DashboardFeature,
} from "@/types/dashboard.types";

type RoleWorkspaceProps = {
  user: DashboardUser;
  title: string;
  description: string;
  welcomeDescription: string;
  features: readonly DashboardFeature[];
};

export default function RoleWorkspace({
  user,
  title,
  description,
  welcomeDescription,
  features,
}: RoleWorkspaceProps) {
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

      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="app-section-title">
            Your Workspace
          </h2>

          <p className="app-description">
            These operational features will become
            available as their modules are implemented.
          </p>
        </div>

        <div className="app-grid">
          {features.map((feature) => (
            <DashboardFeatureCard
              key={feature.title}
              title={feature.title}
              description={feature.description}
            />
          ))}
        </div>
      </section>

      <DashboardAccount user={user} />
    </div>
  );
}