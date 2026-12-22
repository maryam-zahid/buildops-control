import RoleWorkspace from "./role-workspace";

import { loadProcurementProjects } from "@/lib/procurement-projects";
import ProcurementOverview from "@/components/procurement/procurement-overview";

import type {
  DashboardProps,
  DashboardFeature,
} from "@/types/dashboard.types";

const features: DashboardFeature[] = [
  {
    title: "Stock",
    description: "Ledger-based stock with issue, return, wastage and opening stock.",
    href: "/dashboard/procurement/stock",
    actionLabel: "Open Stock",
  },
  {
    title: "Material Requests",
    description: "Request materials after checking available stock.",
    href: "/dashboard/procurement/material-requests",
    actionLabel: "Open Requests",
  },
  {
    title: "Purchase Orders",
    description: "Prepare purchase orders following management approval.",
  },
  {
    title: "Goods Receipts",
    description: "Record materials received against purchase orders.",
  },
  {
    title: "Material Rate Log",
    description: "Maintain market rates for cement, steel, bricks, sand and other materials.",
  },
  {
    title: "Supplier Invoices",
    description: "Match supplier invoices with purchase orders and goods receipts.",
  },
  {
    title: "Outgoing Payments",
    description: "Record supplier payments following required approval.",
  },
];

export default async function ProcurementDashboard({
  user,
}: DashboardProps) {
  const { projects } = await loadProcurementProjects(undefined);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

  return (
    <RoleWorkspace
      user={user}
      title="Procurement / Store Officer Dashboard"
      description="Manage construction materials, inventory and procurement."
      welcomeDescription="Maintain accurate stock records, coordinate purchasing and manage authorized supplier transactions."
      features={features}
    >
      {projects.length > 0 && <ProcurementOverview projects={projects} today={today} />}
    </RoleWorkspace>
  );
}