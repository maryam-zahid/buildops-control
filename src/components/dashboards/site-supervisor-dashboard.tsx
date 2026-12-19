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
  },
  {
    title: "Worker Task Distribution",
    description:
      "Coordinate workers and distribute authorized site tasks.",
  },
  {
    title: "Progress Verification",
    description:
      "Review submitted work quantities, photographs and supporting evidence.",
  },
  {
    title: "Daily Site Reports",
    description:
      "Record daily manpower, material usage, equipment and site activities.",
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

export default function SiteSupervisorDashboard({
  user,
}: DashboardProps) {
  return (
    <RoleWorkspace
      user={user}
      title="Site Supervisor Dashboard"
      description="Coordinate daily construction site operations."
      welcomeDescription="Supervise assigned work, verify worker progress and maintain accurate site records."
      features={features}
    />
  );
}