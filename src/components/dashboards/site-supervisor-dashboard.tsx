import { getSupervisorSummary } from "@/services/dashboard.service";
import { loadProcurementProjects } from "@/lib/procurement-projects";
import { todayInPakistan } from "@/lib/dates";
import { SupervisorDemoPanel } from "./demo-panels";
import { ReadinessDelayWidgets } from "./live-readiness-delays";

import RoleWorkspace from "./role-workspace";

import type {
  DashboardProps,
  DashboardFeature,
} from "@/types/dashboard.types";

const features: DashboardFeature[] = [
  {
    title: "Assigned Tasks",
    description:
      "Review construction tasks assigned to your supervision.",
    href: "/dashboard/site/tasks",
    actionLabel: "Open Tasks",
  },
  {
    title: "Worker Task Distribution",
    description:
      "Coordinate workers and distribute authorized site tasks.",
    href: "/dashboard/site/tasks",
    actionLabel: "Assign Workers",
  },
  {
    title: "Progress Verification",
    description:
      "Review submitted work quantities, photographs and supporting evidence.",
    href: "/dashboard/site/verification",
    actionLabel: "Open Queue",
  },
  {
    title: "Daily Site Reports",
    description:
      "Record daily manpower, material usage, equipment and site activities.",
    href: "/dashboard/site/daily-reports",
    actionLabel: "Open Reports",
  },
  {
    title: "Quality Inspections",
    description:
      "Complete inspection checklists and record defects or reinspection requirements (open a project).",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
  },
  {
    title: "Site Issues and RFIs",
    description:
      "Report construction issues and requests for information.",
    href: "/dashboard/site/issues",
    actionLabel: "Open Issues",
  },
  {
    title: "Material Receipts",
    description:
      "Goods received today are shown on the Daily Site Report.",
    href: "/dashboard/site/daily-reports",
    actionLabel: "Open Daily Reports",
  },
  {
    title: "Budget Change Requests",
    description:
      "Submit justified budget change requests for management review (open a project).",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
  },
];

export default async function SiteSupervisorDashboard({
  user,
}: DashboardProps) {
  const [summary, { projects }] = await Promise.all([getSupervisorSummary(), loadProcurementProjects(undefined)]);

  return (
    <RoleWorkspace
      user={user}
      title="Site Supervisor Dashboard"
      description="Coordinate daily construction site operations."
      welcomeDescription="Supervise assigned work, verify worker progress and maintain accurate site records."
      features={features}
      statistics={[
        { label: "Open Supervised Tasks", value: summary.supervisedTasks, description: "Tasks you supervise" },
        { label: "Awaiting Verification", value: summary.pendingVerifications, description: "Reports in your queue", tone: "warning" },
        { label: "Active Workers", value: summary.activeWorkers, description: "Worker assignments on your tasks" },
        {
          label: "Daily Report Today",
          value: summary.dailyReportSubmittedToday ? 1 : 0,
          description: summary.dailyReportSubmittedToday ? "Submitted for today" : "Not submitted yet",
          tone: summary.dailyReportSubmittedToday ? "success" : "danger",
        },
      ]}
    >
      {projects.length > 0 && <ReadinessDelayWidgets projects={projects} />}
      {projects.length > 0 && <SupervisorDemoPanel projects={projects} today={todayInPakistan()} />}
    </RoleWorkspace>
  );
}