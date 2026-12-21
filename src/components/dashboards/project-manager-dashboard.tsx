import Link from "next/link";

import Card, { CardHeader } from "@/components/ui/card";

import { formatDate, formatPercent } from "@/constants/project";

import { getProjectManagerSummary } from "@/services/dashboard.service";

import RoleWorkspace from "./role-workspace";

import type {
  DashboardProps,
  DashboardFeature,
} from "@/types/dashboard.types";

const features: DashboardFeature[] = [
  {
    title: "Project Management",
    description:
      "Open the construction projects assigned to you by the administrator.",
    href: "/dashboard/projects",
    actionLabel: "Open Projects",
  },
  {
    title: "Work Breakdown Structure",
    description:
      "Organize project phases, tasks, subtasks and work assignments.",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
  },
  {
    title: "Schedule and Gantt Chart",
    description:
      "Monitor task dependencies, critical paths and planned schedules.",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
  },
  {
    title: "Progress Monitoring",
    description:
      "Monitor supervisor-verified construction progress.",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
  },
  {
    title: "Approvals",
    description:
      "Review material requests, budget changes, drawings and matched invoices.",
  },
  {
    title: "Cost Management",
    description:
      "Monitor project budgets, expenses and financial performance.",
  },
  {
    title: "Readiness and Delays",
    description:
      "Review task readiness conditions and recorded delay causes.",
  },
  {
    title: "Project Reports",
    description:
      "Review project schedules, progress, costs and performance reports.",
  },
];

export default async function ProjectManagerDashboard({
  user,
}: DashboardProps) {
  const summary = await getProjectManagerSummary();

  return (
    <RoleWorkspace
      user={user}
      title="Project Manager Dashboard"
      description="Plan, coordinate and monitor construction projects."
      welcomeDescription="Manage project schedules, work assignments, approvals and overall project performance."
      features={features}
      statistics={[
        { label: "My Projects", value: summary.projectCount, description: "Projects you are a member of" },
        { label: "Average Verified Progress", value: formatPercent(summary.averageProgress), description: "Across your assigned projects", tone: "success" },
        { label: "Tasks In Progress", value: summary.activeTasks, description: "Started and not yet completed" },
        { label: "Awaiting Verification", value: summary.pendingVerifications, description: "Worker reports not yet reviewed", tone: "warning" },
      ]}
    >
      <Card>
        <CardHeader
          title="Overdue Critical Tasks"
          description="Critical-path tasks past their planned finish date delay the whole project."
        />

        {summary.overdueCritical.length === 0 ? (
          <p className="app-description">No critical task is overdue.</p>
        ) : (
          <ul className="divide-y divide-border">
            {summary.overdueCritical.map((task) => (
              <li key={task.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 tablet:flex-row tablet:items-center tablet:justify-between">
                <Link
                  href={`/dashboard/projects/${task.projectId}/tasks/${task.id}`}
                  className="font-medium hover:text-primary-text"
                >
                  {task.name}
                  <span className="block text-sm font-normal text-muted">{task.projectName}</span>
                </Link>
                <span className="text-sm font-semibold text-danger">
                  Due {formatDate(task.plannedEnd)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </RoleWorkspace>
  );
}