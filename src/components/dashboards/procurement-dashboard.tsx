import RoleWorkspace from "./role-workspace";

import type {
  DashboardProps,
  DashboardFeature,
} from "@/types/dashboard.types";

const features: DashboardFeature[] = [
  {
    title: "Inventory and Stock",
    description:
      "Monitor available construction materials and stock quantities.",
  },
  {
    title: "Material Requests",
    description:
      "Review requested materials and check available inventory.",
  },
  {
    title: "Purchase Orders",
    description:
      "Prepare purchase orders following management approval.",
  },
  {
    title: "Goods Receipts",
    description:
      "Record materials received against purchase orders.",
  },
  {
    title: "Stock Transactions",
    description:
      "Track issued, returned, rejected and wasted materials.",
  },
  {
    title: "Material Rate Log",
    description:
      "Maintain market rates for cement, steel, bricks, sand and other materials.",
  },
  {
    title: "Supplier Invoices",
    description:
      "Match supplier invoices with purchase orders and goods receipts.",
  },
  {
    title: "Outgoing Payments",
    description:
      "Record supplier payments following required approval.",
  },
];

export default function ProcurementDashboard({
  user,
}: DashboardProps) {
  return (
    <RoleWorkspace
      user={user}
      title="Procurement / Store Officer Dashboard"
      description="Manage construction materials, inventory and procurement."
      welcomeDescription="Maintain accurate stock records, coordinate purchasing and manage authorized supplier transactions."
      features={features}
    />
  );
}