import { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import ProgressBar from "@/components/ui/progress-bar";

import { getClientSummary } from "@/services/dashboard.service";

import RoleWorkspace from "./role-workspace";
import { ClientDemoPanel } from "./demo-panels";
import { ClientConfirmedDelays } from "./live-readiness-delays";

import { todayInPakistan } from "@/lib/dates";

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
      "Review submitted drawings and provide approval decisions (open a project).",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
  },
  {
    title: "Project Invoices and Payments",
    description:
      "Review invoices issued for your projects and recorded payments (open a project).",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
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

      {projects.length > 0 && <ClientConfirmedDelays projects={projects.map((project) => ({ id: project.id, name: project.name }))} />}

      {projects.length > 0 && <ClientDemoPanel projects={projects.map((project) => ({ id: project.id, name: project.name }))} today={todayInPakistan()} />}
    </RoleWorkspace>
  );
}