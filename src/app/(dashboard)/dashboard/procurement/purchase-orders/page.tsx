import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import { LinkButton } from "@/components/ui/button";
import PurchaseOrdersList from "@/components/purchasing/purchase-orders-list";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* R4 Purchase Orders (demo data, real project access). */
export default function PurchaseOrdersPage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      loadingLabel="Loading purchase orders..."
      render={({ projectId, role, today }) => ({
        title: "Purchase Orders",
        description: "Orders to suppliers, usually created from approved material requests.",
        notice: "Demo purchase orders, shared with Material Requests, Goods Receipts, Stock and Supplier Invoices until you reload. Nothing is saved or sent.",
        actions:
          role === Role.PROCUREMENT_OFFICER ? (
            <LinkButton href={`/dashboard/procurement/purchase-orders/new?project=${projectId}`}>New Purchase Order</LinkButton>
          ) : undefined,
        body: <PurchaseOrdersList key={projectId} projectId={projectId} today={today} />,
      })}
    />
  );
}
