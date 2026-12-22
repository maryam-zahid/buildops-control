import RoleWorkspace from "./role-workspace";
import { ArchitectDemoPanel } from "./demo-panels";

import { loadProcurementProjects } from "@/lib/procurement-projects";
import { todayInPakistan } from "@/lib/dates";

import type {
  DashboardProps,
  DashboardFeature,
} from "@/types/dashboard.types";

const features: DashboardFeature[] = [
  {
    title: "Project Requirements",
    description:
      "Review specifications and requirements for authorized projects (read-only).",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
  },
  {
    title: "Drawing Management",
    description:
      "Upload externally prepared architectural and technical drawings (open a project).",
    href: "/dashboard/projects",
    actionLabel: "Choose Project",
  },
  {
    title: "Drawing Revisions",
    description:
      "Submit updated drawing versions and maintain revision history.",
  },
  {
    title: "Approval Status",
    description:
      "Monitor drawing approval decisions from the Client and Project Manager.",
  },
  {
    title: "Review Feedback",
    description:
      "Review comments and requested changes from authorized stakeholders.",
  },
  {
    title: "Technical Clarifications",
    description:
      "Respond to relevant technical questions and requests for information.",
  },
];

export default async function ArchitectDashboard({
  user,
}: DashboardProps) {
  const { projects } = await loadProcurementProjects(undefined);

  return (
    <RoleWorkspace
      user={user}
      title="Architect Dashboard"
      description="Manage construction drawings and technical revisions."
      welcomeDescription="Review project requirements, submit drawing versions and respond to technical feedback."
      features={features}
    >
      <ArchitectDemoPanel projects={projects} today={todayInPakistan()} />
    </RoleWorkspace>
  );
}