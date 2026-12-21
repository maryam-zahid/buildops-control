import { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import ProgressBar from "@/components/ui/progress-bar";

import { getClientSummary } from "@/services/dashboard.service";

import RoleWorkspace from "./role-workspace";

import type {
  DashboardProps,
  DashboardFeature,
} from "@/types/dashboard.types";

const features: DashboardFeature[] = [
  {
    title: "My Projects",
    description:
      "View construction projects authorized for your account.",
    href: "/dashboard/projects",
    actionLabel: "Open Projects",
  },
  {
    title: "Project Progress",
    description:
      "Monitor verified construction progress and project milestones.",
    href: "/dashboard/projects",
    actionLabel: "View Progress",
  },
  {
    title: "Drawing Approvals",
    description:
      "Review submitted drawings and provide approval decisions.",
  },
  {
    title: "Drawing History",
    description:
      "Review authorized drawing versions and approval history.",
  },
  {
    title: "Project Invoices",
    description:
      "Review invoices issued for your authorized construction projects.",
  },
  {
    title: "Payment History",
    description:
      "Review recorded client payments and outstanding balances.",
  },
];

export default async function ClientDashboard({
  user,
}: DashboardProps) {
  const projects = await getClientSummary();

  return (
    <RoleWorkspace
      user={user}
      title="Client Dashboard"
      description="Monitor your construction projects and review project decisions."
      welcomeDescription="Stay informed about your project's verified progress, drawings, invoices and payments."
      features={features}
    >
      <Card className="space-y-5">
        <CardHeader
          title="Verified Progress"
          description="Only work verified by the site supervisor is counted."
        />

        {projects.length === 0 ? (
          <p className="app-description">No project is linked to your account yet.</p>
        ) : (
          projects.map((project) => (
            <div key={project.id} className="flex flex-col gap-3 tablet:flex-row tablet:items-center">
              <div className="min-w-0 flex-1">
                <ProgressBar value={project.progressPercent} label={project.name} />
              </div>
              <LinkButton href={`/dashboard/projects/${project.id}/progress`} variant="secondary" size="small">
                View Progress
              </LinkButton>
            </div>
          ))
        )}
      </Card>
    </RoleWorkspace>
  );
}