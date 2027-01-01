import RoleWorkspace from "./role-workspace";

import { loadProcurementProjects } from "@/lib/procurement-projects";
import { todayInPakistan } from "@/lib/dates";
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
    description: "Prepare purchase orders from approved material requests.",
    href: "/dashboard/procurement/purchase-orders",
    actionLabel: "Open Purchase Orders",
  },
  {
    title: "Goods Receipts",
    description: "Record materials received against purchase orders.",
    href: "/dashboard/procurement/goods-receipts",
    actionLabel: "Open Goods Receipts",
  },
  {
    title: "Materials",
    description: "Company-wide material catalogue used by every project.",
    href: "/dashboard/procurement/materials",
    actionLabel: "Open Materials",
  },
  {
    title: "Suppliers",
    description: "Company-wide supplier register and the materials each supplier supplies.",
    href: "/dashboard/procurement/suppliers",
    actionLabel: "Open Suppliers",
  },
  {
    title: "Material Rate Log",
    description: "Maintain market rates for cement, steel, bricks, sand and other materials.",
    href: "/dashboard/procurement/rates",
    actionLabel: "Open Rate Log",
  },
  {
    title: "Equipment Register",
    description: "Allocate, release and repair site equipment.",
    href: "/dashboard/procurement/equipment",
    actionLabel: "Open Equipment",
  },
  {
    title: "Supplier Invoices",
    description: "Match supplier invoices with purchase orders and goods receipts.",
    href: "/dashboard/finance/supplier-invoices",
    actionLabel: "Open Invoices",
  },
  {
    title: "Outgoing Payments",
    description: "Record supplier payments made outside the system (no bank transfer).",
    href: "/dashboard/finance/payments",
    actionLabel: "Open Payments",
  },
];

export default async function ProcurementDashboard({
  user,
}: DashboardProps) {
  const { projects } = await loadProcurementProjects(undefined);
  const today = todayInPakistan();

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