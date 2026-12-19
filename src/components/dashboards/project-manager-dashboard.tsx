import RoleWorkspace from "./role-workspace";

import type {
  DashboardProps,
  DashboardFeature,
} from "@/types/dashboard.types";

const features: DashboardFeature[] = [
  {
    title: "Project Management",
    description:
      "Manage authorized construction projects and project specifications.",
  },
  {
    title: "Work Breakdown Structure",
    description:
      "Organize project phases, tasks, subtasks and work assignments.",
  },
  {
    title: "Schedule and Gantt Chart",
    description:
      "Monitor task dependencies, critical paths and planned schedules.",
  },
  {
    title: "Progress Monitoring",
    description:
      "Monitor supervisor-verified construction progress.",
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

export default function ProjectManagerDashboard({
  user,
}: DashboardProps) {
  return (
    <RoleWorkspace
      user={user}
      title="Project Manager Dashboard"
      description="Plan, coordinate and monitor construction projects."
      welcomeDescription="Manage project schedules, work assignments, approvals and overall project performance."
      features={features}
    />
  );
}