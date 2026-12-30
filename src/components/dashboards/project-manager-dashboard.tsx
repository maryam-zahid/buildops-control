import Link from "next/link";

import Card, { CardHeader } from "@/components/ui/card";

import { formatDate, formatPercent } from "@/constants/project";

import { getProjectManagerSummary } from "@/services/dashboard.service";
import { getProjectProgress } from "@/services/progress.service";
import { loadProcurementProjects } from "@/lib/procurement-projects";
import { todayInPakistan } from "@/lib/dates";
import SCurveChart from "@/components/progress/s-curve-chart";
import { PmDemoPanel } from "./demo-panels";
import { ReadinessDelayWidgets } from "./live-readiness-delays";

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
    href: "/dashboard/approvals",
    actionLabel: "Open Approvals",
  },
  {
    title: "Cost Management",
    description:
      "BOQ, labour and other costs, client invoices and cost reports (open a project).",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
  },
  {
    title: "Readiness and Delays",
    description:
      "Review task readiness conditions and recorded delay causes (open a project).",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
  },
  {
    title: "Procurement Overview",
    description:
      "Stock, purchase orders, rates and equipment (read-only).",
    href: "/dashboard/procurement/stock",
    actionLabel: "Open Stock",
  },
];

export default async function ProjectManagerDashboard({
  user,
}: DashboardProps) {
  const [summary, { projects }] = await Promise.all([
    getProjectManagerSummary(),
    loadProcurementProjects(undefined),
  ]);
  const firstProject = projects[0] ?? null;
  const progress = firstProject ? await getProjectProgress(firstProject.id) : null;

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

      {firstProject && progress && (
        <Card>
          <CardHeader
            title="Planned vs Verified Progress"
            description={`${firstProject.name} · live S-curve from verified progress reports`}
          />
          <SCurveChart points={progress.sCurve} />
        </Card>
      )}

      {projects.length > 0 && <ReadinessDelayWidgets projects={projects} />}

      {projects.length > 0 && <PmDemoPanel projects={projects} today={todayInPakistan()} />}
    </RoleWorkspace>
  );
}