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
  },
  {
    title: "Project Progress",
    description:
      "Monitor verified construction progress and project milestones.",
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

export default function ClientDashboard({
  user,
}: DashboardProps) {
  return (
    <RoleWorkspace
      user={user}
      title="Client Dashboard"
      description="Monitor your construction projects and review project decisions."
      welcomeDescription="Stay informed about your project's verified progress, drawings, invoices and payments."
      features={features}
    />
  );
}