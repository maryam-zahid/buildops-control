import { getSupervisorSummary } from "@/services/dashboard.service";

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
      "Complete inspection checklists and record defects or reinspection requirements.",
  },
  {
    title: "Site Issues and RFIs",
    description:
      "Report construction issues and requests for information.",
  },
  {
    title: "Material Receipts",
    description:
      "Record and verify material quantities received at the site.",
  },
  {
    title: "Budget Change Requests",
    description:
      "Submit justified budget change requests for management review.",
  },
];

export default async function SiteSupervisorDashboard({
  user,
}: DashboardProps) {
  const summary = await getSupervisorSummary();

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
    />
  );
}